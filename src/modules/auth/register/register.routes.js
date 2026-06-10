const express = require('express');
const router = express.Router();

const registerController = require('./regster.controller');

router.post("/register", registerController.register);

module.exports = router;