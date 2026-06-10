const bcrypt = require("bcrypt");
const prisma = require("../../../config/database");

const registerUser = async ({ name, email, password, dateOfBirth, balighAge }) => {
  // 1. Email check
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    const error = new Error("Email already registered");
    error.statusCode = 409;
    throw error;
  }

  // 2. baligh_year calculate: birth_year + baligh_age
  const birthYear = new Date(dateOfBirth).getFullYear();
  const balighYear = birthYear + Number(balighAge);

  // 3. Password hash
  const hashedPassword = await bcrypt.hash(password, 10);

  // 4. User create
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      dateOfBirth: new Date(dateOfBirth),
      balighAge: Number(balighAge),
      balighYear,
    },
    select: {
      id: true,
      name: true,
      email: true,
      dateOfBirth: true,
      balighAge: true,
      balighYear: true,
      setupStatus: true,
      createdAt: true,
    },
  });

  return user;
};

module.exports = { registerUser };