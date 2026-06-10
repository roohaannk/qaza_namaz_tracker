const prisma = require("../../../config/database");
const { SETUP_STATUS } = require("../../../enum/setup_enum");

const BULK_CHUNK_SIZE = 1000;

const getDaysInMonth = (year, month) => new Date(year, month, 0).getDate();

const chunkArray = (array, size) => {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
};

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
        yearRecords.map((record) => [record.year, record.id])
      );

      const monthData = years.flatMap((year) =>
        Array.from({ length: 12 }, (_, index) => ({
          userId,
          yearRecordId: yearIdByYear.get(year),
          year,
          month: index + 1,
          status: "fully_completed",
          isExpanded: false,
        }))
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
        ])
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
    { timeout: 120000 }
  );
};






const selectYearRange = async (userId, { startYear, endYear }) => {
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
    const error = new Error("Year range already selected for this user");
    error.statusCode = 409;
    throw error;
  }

  const currentYear = new Date().getFullYear();
  const parsedStartYear = Number(startYear);
  const parsedEndYear = Number(endYear);

  if (
    !Number.isInteger(parsedStartYear) ||
    !Number.isInteger(parsedEndYear)
  ) {
    const error = new Error("Start year and end year must be valid numbers");
    error.statusCode = 400;
    throw error;
  }

  if (parsedStartYear > parsedEndYear) {
    const error = new Error("Start year cannot be greater than end year");
    error.statusCode = 400;
    throw error;
  }

  if (parsedStartYear < user.balighYear) {
    const error = new Error(
      `Start year cannot be before baligh year (${user.balighYear})`
    );
    error.statusCode = 400;
    throw error;
  }

  if (parsedEndYear > currentYear) {
    const error = new Error(
      `End year cannot be greater than current year (${currentYear})`
    );
    error.statusCode = 400;
    throw error;
  }

  const years = [];
  for (let year = parsedStartYear; year <= parsedEndYear; year++) {
    years.push(year);
  }

  await prisma.$transaction(async (tx) => {
    await tx.yearRecord.createMany({
      data: years.map((year) => ({
        userId,
        year,
        status: "pending",
        isExpanded: false,
      })),
    });

    await tx.user.update({
      where: { id: userId },
      data: { setupStatus: SETUP_STATUS.INPROGRESS },
    });
  });

  return {
    startYear: parsedStartYear,
    endYear: parsedEndYear,
    yearsCreated: years.length,
    setupStatus: SETUP_STATUS.INPROGRESS,
  };
};

module.exports = { markAllComplete, selectYearRange };
