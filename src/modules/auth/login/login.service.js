const prisma = require("../../../config/database");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const token = jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      dateOfBirth: user.dateOfBirth,
      balighAge: user.balighAge,
      balighYear: user.balighYear,
      setupStatus: user.setupStatus,
      createdAt: user.createdAt,
    },
  };
};

module.exports = { loginUser };
