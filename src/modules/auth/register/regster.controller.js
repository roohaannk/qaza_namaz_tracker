const { registerUser } = require("./register.service");

const register = async (req, res) => {
  try {
    const { name, email, password, date_of_birth, baligh_age } = req.body;

    if (!name || !email || !password || !date_of_birth || !baligh_age) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    if (baligh_age < 1 || baligh_age > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid baligh age",
      });
    }

    const user = await registerUser({
      name,
      email,
      password,
      dateOfBirth: date_of_birth,
      balighAge: baligh_age,
    });

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { register };
