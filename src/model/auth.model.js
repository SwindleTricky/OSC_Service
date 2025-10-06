require("dotenv").config();
const jwt = require("jsonwebtoken");
const oracledb = require("oracledb");
const oraConn = require("../config/oracle.config");
oracledb.initOracleClient();
const dayjs = require("dayjs");
const CryptoJS = require("crypto-js");

const REGISTER_MODEL = async (data, result) => {
  let conn, connDW; // Declare both connections
  let userId = data.employeeCode;
  let userPw = data.password;

  try {
    conn = await oracledb.getConnection(oraConn.user400);
    connDW = await oracledb.getConnection(oraConn.dwuser);
    let resCheck = await conn.execute(
      `SELECT EMP_CODE FROM OSC_ACC WHERE EMP_CODE = :userId`,
      {
        userId: { val: userId, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (resCheck.rows.length > 0) {
      console.log("User already exists");
      result({ status: 0, message: "User already exists" });
      return;
    }
    // If user doesn't exist, proceed to insert
    let resGetDetail = await connDW.execute(
      `SELECT EMPCODE,NAMEALT,SECTION,NAME2 FROM MV_HR_EMP WHERE EMPCODE = :userId`,
      {
        userId: { val: userId, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (resGetDetail.rows.length === 0) {
      console.log("Employee code not found");
      result({ status: 0, message: "Employee code not found" });
      return;
    }
    let empData = resGetDetail.rows[0];
    let res = await conn.execute(
      `INSERT INTO OSC_ACC (EMP_CODE,EMP_NAME_TH,EMP_NAME_ENG,SECTION,ROLE,PSW) 
      VALUES (:userId,:nameTH,:nameEN,:sec,:role,:userPw)`,
      {
        userId: { val: userId, type: oracledb.STRING },
        nameTH: { val: empData.NAME2, type: oracledb.STRING },
        nameEN: { val: empData.NAMEALT, type: oracledb.STRING },
        sec: { val: empData.SECTION, type: oracledb.STRING },
        role: { val: 5, type: oracledb.NUMBER },
        userPw: { val: userPw, type: oracledb.STRING },
      },
      { autoCommit: true } // Add this option
    );
    if (res.rowsAffected > 0) {
      result({ status: 1, message: "Registered successfully" });
    } else {
      result({ status: 0, message: "Failed to register user" });
    }
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
    result({ status: 0, message: err.message }); // Return error to client
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (err) {
        console.error(
          `${dayjs().format(
            "YYYY-MM-DD HH:mm:ss"
          )} : Error closing connection: ${err.message}`
        );
      }
    }
    if (connDW) {
      try {
        await connDW.close();
      } catch (err) {
        console.error(
          `${dayjs().format(
            "YYYY-MM-DD HH:mm:ss"
          )} : Error closing DW connection: ${err.message}`
        );
      }
    }
  }
};

const LOG_IN_MODEL = async (data, result) => {
  let conn;
  const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

  try {
    conn = await oracledb.getConnection(oraConn.user400);
    let res = await conn.execute(
      `SELECT *
       FROM OSC_ACC T1 LEFT JOIN OSC_ROLE T2 ON T1.ROLE = T2.ROLE_ID
       WHERE EMP_CODE = :username`,
      {
        username: { val: data.username, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    if (res.rows.length > 0) {
      const decryptedPassword = CryptoJS.AES.decrypt(
        data.password,
        ENCRYPTION_KEY
      ).toString(CryptoJS.enc.Utf8);
      
      const storedUser = res.rows[0];
      const decryptedStorePassword = CryptoJS.AES.decrypt(
        storedUser.PSW,
        ENCRYPTION_KEY
      ).toString(CryptoJS.enc.Utf8);
      if (decryptedPassword === decryptedStorePassword) {
        delete storedUser.PSW;
        
        // Set token expiration based on remember me
        const expiresIn = data.rememberMe ? process.env.JWT_EXPIRES_IN_REMEMBER : process.env.JWT_EXPIRES_IN;

        // Generate JWT token with dynamic expiration
        const token = jwt.sign(
          { 
            userId: storedUser.EMP_CODE,
            role: storedUser.ROLE_ID  // Change this from ROLE to ROLE_ID
          },
          process.env.JWT_SECRET,
          { expiresIn: expiresIn }
        );

        result({
          status: 1,
          message: "Login successful",
          data: {
            user: {
              ...storedUser,
              role: storedUser.ROLE_ID // Ensure role is included in response
            },
            token: token,
            expiresIn: expiresIn
          }
        });
      } else {
        result({
          status: 0,
          message: "Invalid username or password",
          data: null
        });
      }
    } else {
      result({
        status: 0,
        message: "Invalid username or password",
        data: null
      });
    }
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
    result({
      status: 0,
      message: "Login failed: " + err.message,
      data: null,
    });
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (err) {
        console.error(
          `${dayjs().format(
            "YYYY-MM-DD HH:mm:ss"
          )} : Error closing connection: ${err.message}`
        );
      }
    }
  }
};

module.exports = {
    LOG_IN_MODEL,
    REGISTER_MODEL,
  };
