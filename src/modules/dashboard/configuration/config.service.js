/**
 * Configuration Service
 *
 * API map:
 * - POST /mark-all-completed   -> markAllComplete
 * - POST /select-year-range    -> selectYearRange
 * - POST /select-months        -> selectMonths
 * - POST /select-days          -> selectDays
 * - GET  /calender-list         -> getCalendarYearList
 * - GET  /calender-month-list  -> getCalendarMonthList
 * - GET  /calender-day-list    -> getCalendarDayList
 * - POST /prayer-update        -> updatePrayer
 * - GET  /qaza-summary         -> getQazaSummary
 */

const prisma = require("../../../config/database");
const { SETUP_STATUS } = require("../../../enum/setup_enum");

// --- Shared helpers ---
const BULK_CHUNK_SIZE = 1000;

const PRAYERS = ["fajr", "zohar", "asar", "maghrib", "isha"];
const PRAYER_STATUSES = ["completed", "qaza", "pending"];

const getDaysInMonth = (year, month) => new Date(year, month, 0).getDate();

// --- Prayer Update helpers ---
const parseDateParts = (dateString) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > getDaysInMonth(year, month)
  ) {
    return null;
  }

  return { year, month, day };
};

const isDayAllCompleted = (dayRecord) =>
  PRAYERS.every((prayer) => dayRecord[prayer] === "completed");

const computeMonthStatus = (dayRecords, year, month) => {
  const daysInMonth = getDaysInMonth(year, month);
  const allFullyCompleted =
    dayRecords.length === daysInMonth &&
    dayRecords.every((day) => day.allCompleted);
  const anyCompleted = dayRecords.some((day) =>
    PRAYERS.some((prayer) => day[prayer] === "completed"),
  );

  if (allFullyCompleted) {
    return "fully_completed";
  }

  if (anyCompleted) {
    return "partial";
  }

  return "pending";
};

const computeYearStatus = (monthRecords) => {
  if (monthRecords.length === 0) {
    return "pending";
  }

  if (monthRecords.every((month) => month.status === "fully_completed")) {
    return "fully_completed";
  }

  if (monthRecords.every((month) => month.status === "pending")) {
    return "pending";
  }

  return "partial";
};

const chunkArray = (array, size) => {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
};

// --- API: POST /mark-all-completed ---
// User ne sab namazein parh li hain — balighYear se currentYear tak
// year/month/day records fully_completed + qaza_summary + setup_status = Completed
const markAllComplete = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, balighYear: true, setupStatus: true },
  });

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  if (user.setupStatus === SETUP_STATUS.COMPLETED) {
    const error = new Error("Setup already completed");
    error.statusCode = 409;
    throw error;
  }

  const existingYearCount = await prisma.yearRecord.count({
    where: { userId },
  });

  if (existingYearCount > 0) {
    const error = new Error("Calendar data already exists for this user");
    error.statusCode = 409;
    throw error;
  }

  const currentYear = new Date().getFullYear();
  const years = [];

  for (let year = user.balighYear; year <= currentYear; year++) {
    years.push(year);
  }

  return prisma.$transaction(
    async (tx) => {
      await tx.yearRecord.createMany({
        data: years.map((year) => ({
          userId,
          year,
          status: "fully_completed",
          isExpanded: false,
        })),
      });

      const yearRecords = await tx.yearRecord.findMany({
        where: { userId, year: { in: years } },
        select: { id: true, year: true },
      });

      const yearIdByYear = new Map(
        yearRecords.map((record) => [record.year, record.id]),
      );

      const monthData = years.flatMap((year) =>
        Array.from({ length: 12 }, (_, index) => ({
          userId,
          yearRecordId: yearIdByYear.get(year),
          year,
          month: index + 1,
          status: "fully_completed",
          isExpanded: false,
        })),
      );

      await tx.monthRecord.createMany({ data: monthData });

      const monthRecords = await tx.monthRecord.findMany({
        where: { userId, year: { in: years } },
        select: { id: true, year: true, month: true },
      });

      const monthIdByYearMonth = new Map(
        monthRecords.map((record) => [
          `${record.year}-${record.month}`,
          record.id,
        ]),
      );

      const dayData = [];
      let totalDays = 0;

      for (const year of years) {
        for (let month = 1; month <= 12; month++) {
          const daysInMonth = getDaysInMonth(year, month);

          for (let day = 1; day <= daysInMonth; day++) {
            totalDays += 1;
            dayData.push({
              userId,
              monthRecordId: monthIdByYearMonth.get(`${year}-${month}`),
              date: new Date(Date.UTC(year, month - 1, day)),
              year,
              month,
              fajr: "completed",
              zohar: "completed",
              asar: "completed",
              maghrib: "completed",
              isha: "completed",
              allCompleted: true,
            });
          }
        }
      }

      for (const chunk of chunkArray(dayData, BULK_CHUNK_SIZE)) {
        await tx.dayRecord.createMany({ data: chunk });
      }

      const totalPrayers = totalDays * 5;

      await tx.qazaSummary.upsert({
        where: { userId },
        create: {
          userId,
          totalCompleted: totalPrayers,
          totalRemaining: 0,
          fajrCompleted: totalDays,
          fajrRemaining: 0,
          zoharCompleted: totalDays,
          zoharRemaining: 0,
          asarCompleted: totalDays,
          asarRemaining: 0,
          maghribCompleted: totalDays,
          maghribRemaining: 0,
          ishaCompleted: totalDays,
          ishaRemaining: 0,
        },
        update: {
          totalCompleted: totalPrayers,
          totalRemaining: 0,
          fajrCompleted: totalDays,
          fajrRemaining: 0,
          zoharCompleted: totalDays,
          zoharRemaining: 0,
          asarCompleted: totalDays,
          asarRemaining: 0,
          maghribCompleted: totalDays,
          maghribRemaining: 0,
          ishaCompleted: totalDays,
          ishaRemaining: 0,
          lastUpdated: new Date(),
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { setupStatus: SETUP_STATUS.COMPLETED },
      });

      return {
        yearsCreated: years.length,
        monthsCreated: monthData.length,
        daysCreated: totalDays,
        totalPrayersCompleted: totalPrayers,
        setupStatus: SETUP_STATUS.COMPLETED,
      };
    },
    { timeout: 120000 },
  );
};

// --- API: POST /select-year-range ---
// User specific years select karta hai (pending), baqi years fully_completed
const selectYearRange = async (userId, { selectedYears }) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, balighYear: true, setupStatus: true },
  });

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  if (user.setupStatus === SETUP_STATUS.COMPLETED) {
    const error = new Error("Setup already completed");
    error.statusCode = 409;
    throw error;
  }

  const existingYearCount = await prisma.yearRecord.count({
    where: { userId },
  });

  if (existingYearCount > 0) {
    const error = new Error("Years already selected for this user");
    error.statusCode = 409;
    throw error;
  }

  if (!Array.isArray(selectedYears) || selectedYears.length === 0) {
    const error = new Error("years array is required and must not be empty");
    error.statusCode = 400;
    throw error;
  }

  const currentYear = new Date().getFullYear();
  const parsedSelectedYears = [...new Set(selectedYears.map(Number))];

  if (parsedSelectedYears.some((year) => !Number.isInteger(year))) {
    const error = new Error("All years must be valid numbers");
    error.statusCode = 400;
    throw error;
  }

  for (const year of parsedSelectedYears) {
    if (year < user.balighYear) {
      const error = new Error(
        `Year ${year} cannot be before baligh year (${user.balighYear})`,
      );
      error.statusCode = 400;
      throw error;
    }

    if (year > currentYear) {
      const error = new Error(
        `Year ${year} cannot be greater than current year (${currentYear})`,
      );
      error.statusCode = 400;
      throw error;
    }
  }

  const allYears = [];
  for (let year = user.balighYear; year <= currentYear; year++) {
    allYears.push(year);
  }

  const selectedYearSet = new Set(parsedSelectedYears);

  const yearData = allYears.map((year) => ({
    userId,
    year,
    status: selectedYearSet.has(year) ? "pending" : "fully_completed",
    isExpanded: false,
  }));

  await prisma.$transaction(async (tx) => {
    await tx.yearRecord.createMany({ data: yearData });

    await tx.user.update({
      where: { id: userId },
      data: { setupStatus: SETUP_STATUS.INPROGRESS },
    });
  });

  const pendingYears = parsedSelectedYears.sort((a, b) => a - b);
  const fullyCompletedYears = allYears.filter(
    (year) => !selectedYearSet.has(year),
  );

  return {
    pendingYears,
    fullyCompletedYears,
    yearsCreated: yearData.length,
    pendingCount: pendingYears.length,
    fullyCompletedCount: fullyCompletedYears.length,
    setupStatus: SETUP_STATUS.INPROGRESS,
  };
};

// --- API: POST /select-months ---
// Pending year ke andar specific months select (pending), baqi fully_completed
const selectMonths = async (userId, { year, selectedMonths }) => {
  const parsedYear = Number(year);

  if (!Number.isInteger(parsedYear)) {
    const error = new Error("Year must be a valid number");
    error.statusCode = 400;
    throw error;
  }

  if (!Array.isArray(selectedMonths) || selectedMonths.length === 0) {
    const error = new Error("months array is required and must not be empty");
    error.statusCode = 400;
    throw error;
  }

  const parsedMonths = [...new Set(selectedMonths.map(Number))];

  if (
    parsedMonths.some(
      (month) => !Number.isInteger(month) || month < 1 || month > 12,
    )
  ) {
    const error = new Error(
      "All months must be valid numbers between 1 and 12",
    );
    error.statusCode = 400;
    throw error;
  }

  const yearRecord = await prisma.yearRecord.findFirst({
    where: { userId, year: parsedYear },
    select: { id: true, status: true },
  });

  if (!yearRecord) {
    const error = new Error(`Year record not found for year ${parsedYear}`);
    error.statusCode = 404;
    throw error;
  }

  if (yearRecord.status !== "pending") {
    const error = new Error(
      `Months can only be selected for pending years. Year ${parsedYear} is ${yearRecord.status}`,
    );
    error.statusCode = 400;
    throw error;
  }

  const existingMonthCount = await prisma.monthRecord.count({
    where: { userId, year: parsedYear },
  });

  if (existingMonthCount > 0) {
    const error = new Error(`Months already configured for year ${parsedYear}`);
    error.statusCode = 409;
    throw error;
  }

  const selectedMonthSet = new Set(parsedMonths);

  const monthData = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    return {
      userId,
      yearRecordId: yearRecord.id,
      year: parsedYear,
      month,
      status: selectedMonthSet.has(month) ? "pending" : "fully_completed",
      isExpanded: false,
    };
  });

  await prisma.monthRecord.createMany({ data: monthData });

  const pendingMonths = parsedMonths.sort((a, b) => a - b);
  const fullyCompletedMonths = Array.from(
    { length: 12 },
    (_, index) => index + 1,
  ).filter((month) => !selectedMonthSet.has(month));

  return {
    year: parsedYear,
    pendingMonths,
    fullyCompletedMonths,
    monthsCreated: 12,
    pendingCount: pendingMonths.length,
    fullyCompletedCount: fullyCompletedMonths.length,
  };
};

// --- Qaza Summary helpers (shared) ---
// Used by: select-days, calender-day-list, prayer-update, qaza-summary
const createEmptyQazaSummary = () => ({
  fajrCompleted: 0,
  fajrRemaining: 0,
  zoharCompleted: 0,
  zoharRemaining: 0,
  asarCompleted: 0,
  asarRemaining: 0,
  maghribCompleted: 0,
  maghribRemaining: 0,
  ishaCompleted: 0,
  ishaRemaining: 0,
  totalCompleted: 0,
  totalRemaining: 0,
});

const finalizeQazaSummary = (summary) => {
  summary.totalCompleted = PRAYERS.reduce(
    (total, prayer) => total + summary[`${prayer}Completed`],
    0,
  );
  summary.totalRemaining = PRAYERS.reduce(
    (total, prayer) => total + summary[`${prayer}Remaining`],
    0,
  );
  return summary;
};

const buildQazaSummaryFromDays = (dayRecords) => {
  const summary = createEmptyQazaSummary();

  for (const day of dayRecords) {
    for (const prayer of PRAYERS) {
      if (day[prayer] === "completed") {
        summary[`${prayer}Completed`] += 1;
      } else {
        summary[`${prayer}Remaining`] += 1;
      }
    }
  }

  return finalizeQazaSummary(summary);
};

const recalculateQazaSummary = async (userId) => {
  const allDayRecords = await prisma.dayRecord.findMany({
    where: { userId },
    select: {
      fajr: true,
      zohar: true,
      asar: true,
      maghrib: true,
      isha: true,
    },
  });

  const summary = buildQazaSummaryFromDays(allDayRecords);

  return prisma.qazaSummary.upsert({
    where: { userId },
    create: { userId, ...summary },
    update: { ...summary, lastUpdated: new Date() },
  });
};

const isAllPendingMonthsConfigured = async (tx, userId) => {
  const pendingMonths = await tx.monthRecord.findMany({
    where: { userId, status: "pending" },
    select: { year: true, month: true },
  });

  if (pendingMonths.length === 0) {
    return true;
  }

  for (const monthRecord of pendingMonths) {
    const expectedDays = getDaysInMonth(monthRecord.year, monthRecord.month);
    const dayCount = await tx.dayRecord.count({
      where: {
        userId,
        year: monthRecord.year,
        month: monthRecord.month,
      },
    });

    if (dayCount < expectedDays) {
      return false;
    }
  }

  return true;
};

// --- API: POST /select-days ---
// Pending month ke andar specific days select (pending), baqi completed
// Sab pending months configure hone par setup_status = Completed
const selectDays = async (userId, { year, month, selectedDays }) => {
  const parsedYear = Number(year);
  const parsedMonth = Number(month);

  if (!Number.isInteger(parsedYear)) {
    const error = new Error("Year must be a valid number");
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    const error = new Error("Month must be a valid number between 1 and 12");
    error.statusCode = 400;
    throw error;
  }

  if (!Array.isArray(selectedDays) || selectedDays.length === 0) {
    const error = new Error("days array is required and must not be empty");
    error.statusCode = 400;
    throw error;
  }

  const daysInMonth = getDaysInMonth(parsedYear, parsedMonth);
  const parsedDays = [...new Set(selectedDays.map(Number))];

  if (
    parsedDays.some(
      (day) => !Number.isInteger(day) || day < 1 || day > daysInMonth,
    )
  ) {
    const error = new Error(
      `All days must be valid numbers between 1 and ${daysInMonth}`,
    );
    error.statusCode = 400;
    throw error;
  }

  const monthRecord = await prisma.monthRecord.findFirst({
    where: { userId, year: parsedYear, month: parsedMonth },
    select: { id: true, status: true },
  });

  if (!monthRecord) {
    const yearMonthCount = await prisma.monthRecord.count({
      where: { userId, year: parsedYear },
    });

    const error = new Error(
      yearMonthCount === 0
        ? `No months configured for year ${parsedYear}. Please call select-months API first.`
        : `Month record not found for ${parsedYear}-${parsedMonth}. Ensure this month was selected as pending in select-months.`,
    );
    error.statusCode = 404;
    throw error;
  }

  if (monthRecord.status !== "pending") {
    const error = new Error(
      `Days can only be selected for pending months. Month ${parsedMonth} of ${parsedYear} is ${monthRecord.status}. Include month ${parsedMonth} in your select-months payload.`,
    );
    error.statusCode = 400;
    throw error;
  }

  const existingDayCount = await prisma.dayRecord.count({
    where: { userId, year: parsedYear, month: parsedMonth },
  });

  if (existingDayCount > 0) {
    const error = new Error(
      `Days already configured for ${parsedYear}-${parsedMonth}`,
    );
    error.statusCode = 409;
    throw error;
  }

  const selectedDaySet = new Set(parsedDays);

  const dayData = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const isPendingDay = selectedDaySet.has(day);

    return {
      userId,
      monthRecordId: monthRecord.id,
      date: new Date(Date.UTC(parsedYear, parsedMonth - 1, day)),
      year: parsedYear,
      month: parsedMonth,
      fajr: isPendingDay ? "pending" : "completed",
      zohar: isPendingDay ? "pending" : "completed",
      asar: isPendingDay ? "pending" : "completed",
      maghrib: isPendingDay ? "pending" : "completed",
      isha: isPendingDay ? "pending" : "completed",
      allCompleted: !isPendingDay,
    };
  });

  return prisma.$transaction(async (tx) => {
    await tx.dayRecord.createMany({ data: dayData });

    const pendingDaysCount = parsedDays.length;
    await tx.qazaSummary.upsert({
      where: { userId },
      create: {
        userId,
        totalRemaining: pendingDaysCount * 5,
        fajrRemaining: pendingDaysCount,
        zoharRemaining: pendingDaysCount,
        asarRemaining: pendingDaysCount,
        maghribRemaining: pendingDaysCount,
        ishaRemaining: pendingDaysCount,
        totalCompleted: (daysInMonth - pendingDaysCount) * 5,
        fajrCompleted: daysInMonth - pendingDaysCount,
        zoharCompleted: daysInMonth - pendingDaysCount,
        asarCompleted: daysInMonth - pendingDaysCount,
        maghribCompleted: daysInMonth - pendingDaysCount,
        ishaCompleted: daysInMonth - pendingDaysCount,
      },
      update: {
        totalRemaining: { increment: pendingDaysCount * 5 },
        fajrRemaining: { increment: pendingDaysCount },
        zoharRemaining: { increment: pendingDaysCount },
        asarRemaining: { increment: pendingDaysCount },
        maghribRemaining: { increment: pendingDaysCount },
        ishaRemaining: { increment: pendingDaysCount },
        totalCompleted: { increment: (daysInMonth - pendingDaysCount) * 5 },
        fajrCompleted: { increment: daysInMonth - pendingDaysCount },
        zoharCompleted: { increment: daysInMonth - pendingDaysCount },
        asarCompleted: { increment: daysInMonth - pendingDaysCount },
        maghribCompleted: { increment: daysInMonth - pendingDaysCount },
        ishaCompleted: { increment: daysInMonth - pendingDaysCount },
        lastUpdated: new Date(),
      },
    });

    const setupComplete = await isAllPendingMonthsConfigured(tx, userId);
    let setupStatus = SETUP_STATUS.INPROGRESS;

    if (setupComplete) {
      const allDayRecords = await tx.dayRecord.findMany({
        where: { userId }, 
        select: {
          fajr: true,
          zohar: true,
          asar: true,
          maghrib: true,
          isha: true,
        },
      });

      const summary = buildQazaSummaryFromDays(allDayRecords);

      await tx.qazaSummary.upsert({
        where: { userId },
        create: { userId, ...summary },
        update: { ...summary, lastUpdated: new Date() },
      });

      await tx.user.update({
        where: { id: userId },
        data: { setupStatus: SETUP_STATUS.COMPLETED },
      });

      setupStatus = SETUP_STATUS.COMPLETED;
    }

    const pendingDays = parsedDays.sort((a, b) => a - b);
    const fullyCompletedDays = Array.from(
      { length: daysInMonth },
      (_, index) => index + 1,
    ).filter((day) => !selectedDaySet.has(day));

    return {
      year: parsedYear,
      month: parsedMonth,
      pendingDays,
      fullyCompletedDays,
      daysCreated: daysInMonth,
      pendingCount: pendingDays.length,
      fullyCompletedCount: fullyCompletedDays.length,
      setupStatus,
      setupComplete,
    };
  });
};

// --- API: GET /calender-list ---
// User ke saare year_records fetch karta hai
const getCalendarYearList = async (userId) => {
  const years = await prisma.yearRecord.findMany({
    where: { userId },
    select: {
      id: true,
      year: true,
      status: true,
      isExpanded: true,
      createdAt: true,
    },
    orderBy: { year: "asc" },
  });

  return years;
};

// --- API: GET /calender-month-list?year=2015 ---
// Year click par months fetch; agar nahi hain to lazy generate (fully_completed)
const getCalendarMonthList = async (userId, year) => {
  const parsedYear = Number(year);

  if (!Number.isInteger(parsedYear)) {
    const error = new Error("Year must be a valid number");
    error.statusCode = 400;
    throw error;
  }

  const yearRecord = await prisma.yearRecord.findFirst({
    where: { userId, year: parsedYear },
    select: { id: true, status: true },
  });

  if (!yearRecord) {
    const error = new Error(`Year record not found for year ${parsedYear}`);
    error.statusCode = 404;
    throw error;
  }

  const monthSelect = {
    id: true,
    yearRecordId: true,
    year: true,
    month: true,
    status: true,
    isExpanded: true,
    createdAt: true,
  };

  const existingMonths = await prisma.monthRecord.findMany({
    where: { userId, year: parsedYear },
    select: monthSelect,
    orderBy: { month: "asc" },
  });

  if (existingMonths.length > 0) {
    return {
      year: parsedYear,
      generated: false,
      months: existingMonths,
    };
  }

  const monthData = Array.from({ length: 12 }, (_, index) => ({
    userId,
    yearRecordId: yearRecord.id,
    year: parsedYear,
    month: index + 1,
    status: "fully_completed",
    isExpanded: false,
  }));

  await prisma.monthRecord.createMany({ data: monthData });

  const months = await prisma.monthRecord.findMany({
    where: { userId, year: parsedYear },
    select: monthSelect,
    orderBy: { month: "asc" },
  });

  return {
    year: parsedYear,
    generated: true,
    months,
  };
};

// --- API: GET /calender-day-list?year=2015&month=3 ---
// Month click par days fetch; agar nahi hain to lazy generate (all pending)
// Naye days generate hone par qaza_summary update hoti hai
const getCalendarDayList = async (userId, year, month) => {
  const parsedYear = Number(year);
  const parsedMonth = Number(month);

  if (!Number.isInteger(parsedYear)) {
    const error = new Error("Year must be a valid number");
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    const error = new Error("Month must be a valid number between 1 and 12");
    error.statusCode = 400;
    throw error;
  }

  const monthRecord = await prisma.monthRecord.findFirst({
    where: { userId, year: parsedYear, month: parsedMonth },
    select: { id: true },
  });

  if (!monthRecord) {
    const error = new Error(
      `Month record not found for ${parsedYear}-${parsedMonth}. Please open the year calendar first.`,
    );
    error.statusCode = 404;
    throw error;
  }

  const daySelect = {
    id: true,
    monthRecordId: true,
    date: true,
    year: true,
    month: true,
    fajr: true,
    zohar: true,
    asar: true,
    maghrib: true,
    isha: true,
    allCompleted: true,
    createdAt: true,
  };

  const existingDays = await prisma.dayRecord.findMany({
    where: { userId, year: parsedYear, month: parsedMonth },
    select: daySelect,
    orderBy: { date: "asc" },
  });

  if (existingDays.length > 0) {
    return {
      year: parsedYear,
      month: parsedMonth,
      generated: false,
      days: existingDays,
    };
  }

  const daysInMonth = getDaysInMonth(parsedYear, parsedMonth);

  const dayData = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    return {
      userId,
      monthRecordId: monthRecord.id,
      date: new Date(Date.UTC(parsedYear, parsedMonth - 1, day)),
      year: parsedYear,
      month: parsedMonth,
      fajr: "pending",
      zohar: "pending",
      asar: "pending",
      maghrib: "pending",
      isha: "pending",
      allCompleted: false,
    };
  });

  await prisma.dayRecord.createMany({ data: dayData });

  const days = await prisma.dayRecord.findMany({
    where: { userId, year: parsedYear, month: parsedMonth },
    select: daySelect,
    orderBy: { date: "asc" },
  });

  // await recalculateQazaSummary(userId);

  return {
    year: parsedYear,
    month: parsedMonth,
    generated: true,
    days,
  };
};

// --- API: POST /prayer-update ---
// Ek din ki ek namaz update + month/year status propagation + qaza_summary update
const updateMonthRecordStatus = async (userId, year, month, monthStatus) =>
  prisma.monthRecord.updateMany({
    where: { userId, year, month },
    data: { status: monthStatus },
  });

const updateYearRecordStatus = async (
  userId,
  year,
  currentMonth,
  currentMonthStatus,
) => {
  const yearRecord = await prisma.yearRecord.findFirst({
    where: { userId, year },
    select: { id: true },
  });

  if (!yearRecord) {
    return null;
  }

  const monthRecords = await prisma.monthRecord.findMany({
    where: { userId, year },
    select: { month: true, status: true },
  });

  const normalizedMonths = monthRecords.map((monthRecord) =>
    monthRecord.month === currentMonth
      ? { status: currentMonthStatus }
      : monthRecord,
  );

  const yearStatus = computeYearStatus(normalizedMonths);

  return prisma.yearRecord.update({
    where: { id: yearRecord.id },
    data: { status: yearStatus },
  });
};

const updatePrayer = async (userId, { date, prayer, status }) => {
  const normalizedPrayer = String(prayer).toLowerCase();
  const normalizedStatus = String(status).toLowerCase();

  if (!PRAYERS.includes(normalizedPrayer)) {
    const error = new Error(
      "Invalid prayer. Allowed: fajr, zohar, asar, maghrib, isha",
    );
    error.statusCode = 400;
    throw error;
  }

  if (!PRAYER_STATUSES.includes(normalizedStatus)) {
    const error = new Error(
      "Invalid status. Allowed: completed, qaza, pending",
    );
    error.statusCode = 400;
    throw error;
  }

  const dateParts = parseDateParts(date);

  if (!dateParts) {
    const error = new Error("Invalid date. Use format YYYY-MM-DD");
    error.statusCode = 400;
    throw error;
  }

  const { year, month, day } = dateParts;

  const dayRecord = await prisma.dayRecord.findFirst({
    where: {
      userId,
      year,
      month,
      date: new Date(Date.UTC(year, month - 1, day)),
    },
  });

  if (!dayRecord) {
    const error = new Error(`Day record not found for ${date}`);
    error.statusCode = 404;
    throw error;
  }

  const updatedPrayerData = {
    [normalizedPrayer]: normalizedStatus,
  };
  const allCompleted = isDayAllCompleted({
    ...dayRecord,
    ...updatedPrayerData,
  });

  const updatedDay = await prisma.dayRecord.update({
    where: { id: dayRecord.id },
    data: {
      ...updatedPrayerData,
      allCompleted,
    },
    select: {
      id: true,
      monthRecordId: true,
      date: true,
      year: true,
      month: true,
      fajr: true,
      zohar: true,
      asar: true,
      maghrib: true,
      isha: true,
      allCompleted: true,
    },
  });

  const monthDays = await prisma.dayRecord.findMany({
    where: { userId, year, month },
    select: {
      allCompleted: true,
      fajr: true,
      zohar: true,
      asar: true,
      maghrib: true,
      isha: true,
    },
  });

  const monthStatus = computeMonthStatus(monthDays, year, month);

  const [, yearRecord, qazaSummary] = await Promise.all([
    updateMonthRecordStatus(userId, year, month, monthStatus),
    updateYearRecordStatus(userId, year, month, monthStatus),
    recalculateQazaSummary(userId),
  ]);

  const refreshedMonth = await prisma.monthRecord.findFirst({
    where: { userId, year, month },
    select: { id: true, status: true },
  });

  const refreshedYear = await prisma.yearRecord.findFirst({
    where: { userId, year },
    select: { id: true, status: true },
  });

  return {
    day: updatedDay,
    monthStatus: refreshedMonth?.status || monthStatus,
    yearStatus: refreshedYear?.status || yearRecord?.status,
    qazaSummary: qazaSummary ? formatQazaSummaryResponse(qazaSummary) : null,
  };
};

// --- API: GET /qaza-summary ---
// qaza_summary table se fetch + Flutter-friendly response format
const formatQazaSummaryResponse = (summary) => ({
  totalRemaining: summary.totalRemaining,
  totalCompleted: summary.totalCompleted,
  perPrayer: {
    fajr: {
      remaining: summary.fajrRemaining,
      completed: summary.fajrCompleted,
    },
    zohar: {
      remaining: summary.zoharRemaining,
      completed: summary.zoharCompleted,
    },
    asar: {
      remaining: summary.asarRemaining,
      completed: summary.asarCompleted,
    },
    maghrib: {
      remaining: summary.maghribRemaining,
      completed: summary.maghribCompleted,
    },
    isha: {
      remaining: summary.ishaRemaining,
      completed: summary.ishaCompleted,
    },
  },
});

const getQazaSummary = async (userId) => {
  const summary = await prisma.qazaSummary.findUnique({
    where: { userId },
  });

  if (!summary) {
    return null;
  }

  return formatQazaSummaryResponse(summary);
};

module.exports = {
  // Setup APIs
  markAllComplete, // POST /mark-all-completed
  selectYearRange, // POST /select-year-range
  selectMonths, // POST /select-months
  selectDays, // POST /select-days
  // Calendar APIs
  getCalendarYearList, // GET /calender-list
  getCalendarMonthList, // GET /calender-month-list
  getCalendarDayList, // GET /calender-day-list
  // Tracking APIs
  updatePrayer, // POST /prayer-update
  getQazaSummary, // GET /qaza-summary
};
