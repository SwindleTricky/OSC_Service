const dayjs = require("dayjs");
const AUTH_MODEL = require("../model/auth.model");

exports.LOG_IN = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : LOG_IN`);
  console.log(req.body);
  try {
    let data = {
      username: req.body.username,
      password: req.body.password,
      rememberMe: req.body.rememberMe || false, // Add remember me flag
    };

    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await AUTH_MODEL.LOG_IN_MODEL(data, (result) => {
        if (result.status === 0) {
          console.log({
            status: result.status,
            message: result.message,
          });
          res.status(401).json({
            status: result.status,
            message: result.message,
          });
        } else {
          console.log({
            status: result.status,
            message: result.message,
            data: result.data,
          });
          res.status(200).json({
            status: result.status,
            message: result.message,
            data: result.data,
          });
        }
      });
    }
  } catch (err) {
    console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} At LOG_IN: ${err}`);
    res.status(500).send("Internal Server Error");
  }
};

exports.REGISTER = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : REGISTER`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await AUTH_MODEL.REGISTER_MODEL(data, (result) => {
        if (result.status === 0) {
          res.status(400).send(result);
        } else {
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} At REGISTER: ${err}`);
    res.status(500).send("Internal Server Error");
  }
};
