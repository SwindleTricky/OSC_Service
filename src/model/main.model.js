require("dotenv").config();
const jwt = require("jsonwebtoken");
const oracledb = require("oracledb");
const oraConn = require("../config/oracle.config");
oracledb.initOracleClient();
const dayjs = require("dayjs");
const CryptoJS = require("crypto-js");
const fs = require("fs");
const axios = require("axios");
const CHKMAT = require("./backlog.model");

const filterMT50 = async (data, result) => {
  // Create a Set to store PART_NO that exist in schmeuc
  const existingParts = new Set();

  // Check each part in schmeuc database
  for (const row of res.rows) {
    const schmeucRes = await schmeuc.execute(
      `Select Mv4001wf.Cd05185 PART_NO
         From Schm_C600_Mtl.Mv4001wf Mv4001wf
         Left Join Schm_C600_Mtl.MV0008 MV0008
         on Mv4001wf.CD05185 = MV0008.CD05185
         WHERE Mv4001wf.CD05185 = :partNo
         AND Mv4001WF.HI31506 = (SELECT MAX(Mv4001WF.HI31506) 
                                FROM Schm_C600_Mtl.Mv4001wf Mv4001wf 
                                WHERE Mv4001wf.CD05185 = :partNo)
         AND Mv4001WF.HI31507 >= TRUNC(SYSDATE)`,
      {
        partNo: { val: row.PART_NO },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    if (schmeucRes.rows.length > 0) {
      existingParts.add(row.PART_NO);
    }
  }
  return existingParts;
};

const GET_QO_MODEL_RECOVER = async (data, result) => {
  let conn, conn400, schmeuc;
  let stDate = data.stDate;
  let enDate = data.enDate;
  console.log(stDate, enDate);

  try {
    schmeuc = await oracledb.getConnection(oraConn.schmeuc);
    conn = await oracledb.getConnection(oraConn.b40user);

    // Get initial data from MT400_PART_COSTING
    let res = await conn.execute(
      `SELECT T1.CT_ID,T1.QUO_NO,T1.PART_NO,T2.PART_NAME,T1.CUST_NAME,T1.REQ_QTY,
      T1.CREATE_DATE,T1.PT_NAME,T2.DW_PATH,T1.RANK_NAME,T1.LT,T2.ORDER_TYPE,T2.PART_TYPE,T1.UNIT_PRICE
      FROM MT400_PART_COSTING T1
      LEFT JOIN MT400_PART_QUOTATION T2 ON T1.PART_NO = T2.PART_NO 
      WHERE T1.CREATE_DATE BETWEEN 
        TO_DATE(:stDate, 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN')
        AND TO_DATE(:enDate, 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN')+1
        AND UPPER(T2.PART_TYPE) <> UPPER('Modify')
        AND T1.PART_NO LIKE 'DWG%'`,
      {
        stDate: { val: stDate, type: oracledb.STRING },
        enDate: { val: enDate, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // Process each row
    for (const row of res.rows) {
      const schmeucRes = await schmeuc.execute(
        `Select 
Mv4001wf.Cd05185 PART_NO, Mv4001wf.Dh00070 PART_NAME,
MV0008.cd00042A, Mv4001wf.Ni31013 LT, 
Mv4001wf.Tk30271_01 PRICE,
Mv4001wf.Cd00099 VENDOR_CD , Mv4001wF.NO32415 GQS, Mv4001WF.HI31506 EFF_DATE,Mv4001WF.HI31507 END_DATE,
Mv4001WF.CD00159 BUYER_CD
From Schm_C600_Mtl.Mv4001wf Mv4001wf
Left Join Schm_C600_Mtl.MV0008 MV0008
on Mv4001wf.CD05185 = MV0008.CD05185
WHERE Mv4001wf.CD05185 = :partNo
AND Mv4001WF.HI31506 = (SELECT MAX(Mv4001WF.HI31506) FROM Schm_C600_Mtl.Mv4001wf Mv4001wf WHERE Mv4001wf.CD05185 = :partNo)
AND Mv4001WF.HI31507 >= TRUNC(SYSDATE)`,
        {
          partNo: { val: row.PART_NO },
        },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      console.log(`Checking part ${row.PART_NO} in schmeuc...`);

      // If part exists in schmeuc, submit to GQS
      if (schmeucRes.rows.length > 0) {
        console.log(
          `Part ${row.PART_NO} found in schmeuc, preparing GQS submission...`
        );
        console.log(row);
        console.log(schmeucRes.rows[0]);
        const schmeucData = schmeucRes.rows[0];
        const gqsData = {
          CT_ID: row.CT_ID,
          QUO_NO: row.QUO_NO,
          GQS_NO: schmeucData.GQS,
          PART_NO: row.PART_NO,
          PART_NAME: row.PART_NAME,
          CUST_NAME: row.CUST_NAME,
          REQ_QTY: row.REQ_QTY,
          DW_PATH: row.DW_PATH,
          RANK_NAME: row.RANK_NAME,
          VENDOR_CD: schmeucData.VENDOR_CD,
          BC: schmeucData.BUYER_CD,
          LT: schmeucData.LT,
          PRICE: schmeucData.PRICE,
          PRIORITY: 10,
        };

        // Submit to GQS with the schmeuc data
        await SUBMIT_GQS_MODEL(gqsData, (submitResult) => {
          console.log(
            `GQS submission for ${row.PART_NO}: ${submitResult.message}`
          );
        });
      }
      // If part doesn't exist in schmeuc, do nothing
    }

    // Get final list with GQS status
    conn400 = await oracledb.getConnection(oraConn.user400);
    let res400 = await conn400.execute(
      `SELECT DISTINCT QUO_NO, PART_NO FROM OSC_GQS_ISSUE`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const gqsLookup = new Set(
      res400.rows.map((row) => `${row.QUO_NO}-${row.PART_NO}`)
    );

    // Add GQS_ISSUE flag to rows
    const finalResult = res.rows.map((row) => ({
      ...row,
      GQS_ISSUE: gqsLookup.has(`${row.QUO_NO}-${row.PART_NO}`) ? 1 : 0,
    }));

    result(finalResult);
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
  } finally {
    // Close all connections
    for (const connection of [conn, conn400, schmeuc]) {
      if (connection) {
        try {
          await connection.close();
        } catch (err) {
          console.error(
            `${dayjs().format(
              "YYYY-MM-DD HH:mm:ss"
            )} : Error closing connection: ${err.message}`
          );
        }
      }
    }
  }
};

const GET_QO_MODEL = async (data, result) => {
  let conn, conn400;
  let stDate = data.stDate;
  let enDate = data.enDate;
  console.log(stDate, enDate);

  try {
    conn = await oracledb.getConnection(oraConn.b40user);
    let res = await conn.execute(
      `SELECT
    TO_CHAR(T_MONTH.SEQ_MONTH, 'FM0000') AS SEQ, -- เปลี่ยนชื่อคอลัมน์เป็น SEQ
    T_MONTH.CT_ID,
    T_MONTH.QUO_NO,
    T_MONTH.PART_NO,
    T_MONTH.PART_NAME,
    T_MONTH.CUST_NAME,
    T_MONTH.REQ_QTY,
    T_MONTH.CREATE_DATE,
    T_MONTH.PT_NAME,
    T_MONTH.DW_PATH,
    T_MONTH.RANK_NAME,
    T_MONTH.LT,
    T_MONTH.ORDER_TYPE,
    T_MONTH.PART_TYPE,
    T_MONTH.UNIT_PRICE
FROM
    (
        -- Subquery ชั้นใน: ดึงข้อมูลทั้งหมดของเดือนที่เกี่ยวข้องและคำนวณ SEQ สำหรับทั้งเดือน
        SELECT
            T1.CT_ID,
            T1.QUO_NO,
            T1.PART_NO,
            T2.PART_NAME,
            T1.CUST_NAME,
            T1.REQ_QTY,
            T1.CREATE_DATE,
            T1.PT_NAME,
            T2.DW_PATH,
            T1.RANK_NAME,
            T1.LT,
            T2.ORDER_TYPE,
            T2.PART_TYPE,
            T1.UNIT_PRICE,
            -- คำนวณลำดับ (SEQ) สำหรับทั้งเดือน
            ROW_NUMBER() OVER (
                PARTITION BY TO_CHAR(T1.CREATE_DATE, 'YYYYMM') -- แบ่งกลุ่มตามปีและเดือน
                ORDER BY T1.CREATE_DATE ASC, T1.CT_ID ASC -- จัดเรียงเพื่อกำหนดลำดับที่แน่นอน
            ) AS SEQ_MONTH
        FROM
            MT400_PART_COSTING T1
        LEFT JOIN
            MT400_PART_QUOTATION T2 ON T1.PART_NO = T2.PART_NO
        WHERE
            -- กรองข้อมูลสำหรับเดือนที่ต้องการ (เช่น เดือนกรกฎาคม 2025 ทั้งเดือน)
--            T1.CREATE_DATE BETWEEN
--                TO_DATE('01-JUL-25', 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN')
--                AND TO_DATE('31-JUL-25', 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN') + 1 -- ครอบคลุมถึงสิ้นเดือน
            T1.CREATE_DATE LIKE :thisMonth
            AND T2.PART_TYPE <> 'Modify'
            AND T1.PART_NO LIKE 'DWG%'
            AND T1.PT_NAME = 'PMK35'
    ) T_MONTH
WHERE
    -- Subquery ชั้นนอก: กรองข้อมูลเฉพาะช่วงวันที่ที่คุณต้องการแสดง
    T_MONTH.CREATE_DATE BETWEEN
        TO_DATE(:stDate, 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN')
        AND TO_DATE(:enDate, 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN') + 1`,
      {
        stDate: { val: stDate, type: oracledb.STRING },
        thisMonth: { val: `%${stDate.slice(3)}%`, type: oracledb.STRING },
        enDate: { val: enDate, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // Get GQS data
    conn400 = await oracledb.getConnection(oraConn.user400);
    let res400 = await conn400.execute(
      `SELECT DISTINCT QUO_NO, PART_NO FROM OSC_GQS_ISSUE`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // Create a lookup map for faster checking
    const gqsLookup = new Set(
      res400.rows.map((row) => `${row.QUO_NO}-${row.PART_NO}`)
    );

    // Add GQS_ISSUE flag to each row
    const finalResult = res.rows.map((row) => ({
      ...row,
      GQS_ISSUE: gqsLookup.has(`${row.QUO_NO}-${row.PART_NO}`) ? 1 : 0,
    }));

    result(finalResult);
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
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
    if (conn400) {
      try {
        await conn400.close();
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

const GET_SUPPLIER_MODEL = async (data, result) => {
  let conn, conn400;
  let rank = data.rank;
  try {
    conn = await oracledb.getConnection(oraConn.b40user);
    conn400 = await oracledb.getConnection(oraConn.user400);
    let res = await conn400.execute(
      `SELECT T1.VENDOR_KEY,T1.RANK,T2.VENDOR_CD,T2.VENDOR_NAME
       FROM OSC_VENDOR_RANK T1
LEFT JOIN OSC_VENDER T2 ON T1.VENDOR_KEY = T2.VENDOR_KEY
WHERE RANK = :rank`,
      {
        rank: { val: rank, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    result(res.rows);
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
  } finally {
    if (conn400) {
      try {
        await conn400.close();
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

const SUBMIT_GQS_MODEL = async (data, result) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oraConn.user400);

    // Check if record already exists
    const checkExisting = await conn.execute(
      `SELECT 1 FROM OSC_GQS_ISSUE 
       WHERE PART_NO = :PART_NO 
       AND QUO_NO = :QUO_NO 
       AND GQS_NO = :GQS_NO
       AND VENDOR_CD = :VENDOR_CD`,
      {
        PART_NO: { val: data.PART_NO },
        QUO_NO: { val: data.QUO_NO },
        GQS_NO: { val: data.GQS_NO },
        VENDOR_CD: { val: data.VENDOR_CD },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // Only insert if record doesn't exist
    if (checkExisting.rows.length === 0) {
      let res = await conn.execute(
        `INSERT INTO OSC_GQS_ISSUE 
        (CT_ID, QUO_NO, GQS_NO, PART_NO, PART_NAME, CUST_NAME, REQ_QTY, DW_PATH, RANK, VENDOR_CD, BC, LT, PRICE, PRIORITY, PART_NO_TF, PART_NAME_TF) 
         VALUES 
         (:CT_ID, :QUO_NO, :GQS_NO, :PART_NO, :PART_NAME, :CUST_NAME, :REQ_QTY, :DW_PATH, :RANK_NAME, :VENDOR_CD, :BC, :LT, :PRICE, :PRIORITY, :PART_NO_TF, :PART_NAME_TF)`,
        {
          CT_ID: { val: data.CT_ID },
          QUO_NO: { val: data.QUO_NO },
          GQS_NO: { val: data.GQS_NO },
          PART_NO: { val: data.PART_NO },
          PART_NAME: { val: data.PART_NAME },
          CUST_NAME: { val: data.CUST_NAME },
          REQ_QTY: { val: data.REQ_QTY },
          DW_PATH: { val: data.DW_PATH },
          RANK_NAME: { val: data.RANK_NAME },
          VENDOR_CD: { val: data.VENDOR_CD },
          BC: { val: data.BC || null },
          LT: { val: data.LT || null },
          PRICE: { val: data.PRICE || null },
          PRIORITY: { val: data.PRIORITY || null }, // Default priority to 10 if not provided
          PART_NO_TF: { val: data.PART_NO_TF || null },
          PART_NAME_TF: { val: data.PART_NAME_TF || null },
        },
        { autoCommit: true }
      );

      if (res.rowsAffected > 0) {
        result({ status: 1, message: "Data submitted successfully" });
      } else {
        result({ status: 0, message: "Failed to submit data" });
      }
    } else {
      result({ status: 0, message: "Record already exists" });
    }
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
    result({ status: 0, message: err.message });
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

const ADD_PRICE_MODEL = async (data, result) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oraConn.user400);

    // First check if record exists and get existing data
    const checkExisting = await conn.execute(
      `SELECT * FROM OSC_GQS_ISSUE 
       WHERE PART_NO = :PART_NO 
       AND GQS_NO = :GQS_NO 
       AND VENDOR_CD = :VENDOR_CD`,
      {
        PART_NO: data.PART_NO,
        GQS_NO: data.GQS_NO,
        VENDOR_CD: data.VENDOR_CD,
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    let res;
    if (checkExisting.rows.length > 0) {
      // Update existing record
      res = await conn.execute(
        `UPDATE OSC_GQS_ISSUE 
         SET PRICE = :PRICE,
             LT = :LT,
             BC = :BC,
             APPLY_DATE = TO_DATE(:APPLY_DATE, 'YYYY-MM-DD'),
             PRIORITY = :PRIORITY 
         WHERE PART_NO = :PART_NO 
         AND GQS_NO = :GQS_NO 
         AND VENDOR_CD = :VENDOR_CD`,
        {
          PRICE: data.PRICE,
          LT: data.LT,
          BC: data.BC,
          APPLY_DATE: data.APPLY_DATE,
          PRIORITY: data.PRIORITY,
          PART_NO: data.PART_NO,
          GQS_NO: data.GQS_NO,
          VENDOR_CD: data.VENDOR_CD,
        },
        { autoCommit: true }
      );
    } else {
      // Get existing record data first
      const existingRecord = await conn.execute(
        `SELECT * FROM OSC_GQS_ISSUE 
         WHERE PART_NO = :PART_NO 
         AND GQS_NO = :GQS_NO 
         AND ROWNUM = 1`,
        {
          PART_NO: data.PART_NO,
          GQS_NO: data.GQS_NO,
        },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );

      const existingData = existingRecord.rows[0] || {};

      // Insert new record
      res = await conn.execute(
        `INSERT INTO OSC_GQS_ISSUE 
         (CT_ID, QUO_NO, GQS_NO, PART_NO, PART_NAME,
          CUST_NAME, REQ_QTY, DW_PATH, RANK, VENDOR_CD,
          BC, LT, PRICE, PRIORITY, APPLY_DATE)
         VALUES 
         (:CT_ID, :QUO_NO, :GQS_NO, :PART_NO, :PART_NAME,
          :CUST_NAME, :REQ_QTY, :DW_PATH, :RANK, :VENDOR_CD,
          :BC, :LT, :PRICE, :PRIORITY, TO_DATE(:APPLY_DATE, 'YYYY-MM-DD'))`,
        {
          CT_ID: existingData.CT_ID,
          QUO_NO: existingData.QUO_NO,
          GQS_NO: data.GQS_NO,
          PART_NO: data.PART_NO,
          PART_NAME: existingData.PART_NAME,
          CUST_NAME: existingData.CUST_NAME,
          REQ_QTY: existingData.REQ_QTY,
          DW_PATH: existingData.DW_PATH,
          RANK: existingData.RANK,
          VENDOR_CD: data.VENDOR_CD,
          BC: data.BC,
          LT: data.LT,
          PRICE: data.PRICE,
          PRIORITY: data.PRIORITY,
          APPLY_DATE: data.APPLY_DATE,
        },
        { autoCommit: true }
      );
    }

    if (res.rowsAffected > 0) {
      result({
        status: 1,
        message:
          checkExisting.rows.length > 0
            ? "Data updated successfully"
            : "Data inserted successfully",
      });
    } else {
      result({ status: 0, message: "Failed to process data" });
    }
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
    result({ status: 0, message: err.message });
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

const GET_EXPORT_DATA_MODEL = async (data, result) => {
  let conn, conn400;
  let stDate = data.stDate;
  let enDate = data.enDate;

  try {
    conn = await oracledb.getConnection(oraConn.b40user);
    let res = await conn.execute(
      `SELECT T1.PART_NO, T2.PART_NAME, T1.REQ_QTY, T1.RANK_NAME
       FROM MT400_PART_COSTING T1
       LEFT JOIN MT400_PART_QUOTATION T2 ON T1.PART_NO = T2.PART_NO 
       WHERE T1.CREATE_DATE BETWEEN 
         TO_DATE(:stDate, 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN')
         AND TO_DATE(:enDate, 'DD-MON-YY', 'NLS_DATE_LANGUAGE = AMERICAN')+1`,
      {
        stDate: { val: stDate, type: oracledb.STRING },
        enDate: { val: enDate, type: oracledb.STRING },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    conn400 = await oracledb.getConnection(oraConn.user400);
    let res400 = await conn400.execute(
      `SELECT T2.VENDOR_NAME, T1.RANK 
       FROM OSC_VENDOR_RANK T1 
       LEFT JOIN OSC_VENDER T2 ON T1.VENDOR_KEY = T2.VENDOR_KEY`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // Group vendors with their parts
    const groupedData = res400.rows.reduce((acc, vendor) => {
      if (!acc[vendor.VENDOR_NAME]) {
        acc[vendor.VENDOR_NAME] = {
          vendor_name: vendor.VENDOR_NAME,
          part_list: [],
        };
      }

      // Find matching parts for this vendor's rank
      const matchingParts = res.rows
        .filter((part) => part.RANK_NAME === vendor.RANK)
        .map((part) => ({
          part_no: part.PART_NO,
          part_name: part.PART_NAME,
          req_qty: part.REQ_QTY,
        }));

      // Only add parts if there are any matches
      if (matchingParts.length > 0) {
        acc[vendor.VENDOR_NAME].part_list.push(...matchingParts);
      }

      return acc;
    }, {});

    // Convert to array and filter out vendors with no parts
    const resultData = Object.values(groupedData).filter(
      (vendor) => vendor.part_list.length > 0
    );

    result(resultData);
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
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
    if (conn400) {
      try {
        await conn400.close();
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
const GET_GQS_DATA_MODEL = async (data, result) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oraConn.user400);
    let res = await conn.execute(
      `SELECT *
       FROM OSC_GQS_ISSUE WHERE QUO_NO = :QUO_NO AND CT_ID = :CT_ID`,
      {
        QUO_NO: { val: data.QUO_NO },
        CT_ID: { val: data.CT_ID },
      },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    let groupedData = res.rows.reduce((acc, row) => {
      if (!acc[row.GQS_NO]) {
        acc[row.GQS_NO] = {
          GQS_NO: row.GQS_NO,
          CT_ID: row.CT_ID,
          QUO_NO: row.QUO_NO,
          PART_NO: row.PART_NO,
          PART_NAME: row.PART_NAME,
          CUST_NAME: row.CUST_NAME,
          REQ_QTY: row.REQ_QTY,
          DW_PATH: row.DW_PATH,
          RANK_NAME: row.RANK_NAME,
          VENDOR_CD: [],
        };
      }
      acc[row.GQS_NO].VENDOR_CD.push({
        VENDOR_CD: row.VENDOR_CD,
        PRICE: row.PRICE,
        LT: row.LT,
        BC: row.BC,
        APPLY_DATE: row.APPLY_DATE,
      });
      return acc;
    }, {});
    result(groupedData);
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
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

const REQUEST_MODEL = async (data, result) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oraConn.b40user);

    // Process each part in the array
    const insertPromises = data.parts.map(async (part) => {
      let dwgPath = null;

      // Handle PDF file if exists
      if (part.drawingFile?.data) {
        try {
          // Define network share path with domain and proper escaping
          const networkPath =
            "\\\\MTL-440-2406004\\NxGMS\\OSC\\OSC_service\\DWG";

          // Create filename with timestamp to avoid conflicts
          const timestamp = dayjs().format("YYYYMMDDHHmmss");
          const sanitizedDrawingNumber = part.drawingNumber.replace(
            /[^a-zA-Z0-9-]/g,
            ""
          );
          const newFileName = `${sanitizedDrawingNumber}_${timestamp}.pdf`;

          // Full file path
          const filePath = `${networkPath}\\${newFileName}`;

          // Test network share access first
          try {
            // Check if share is accessible
            await fs.promises.access(
              networkPath,
              fs.constants.R_OK | fs.constants.W_OK
            );

            // Convert base64 to buffer
            const fileBuffer = Buffer.from(part.drawingFile.data, "base64");

            // Write file with explicit error handling
            await fs.promises.writeFile(filePath, fileBuffer, {
              flag: "w",
              mode: 0o644,
            });

            // If successful, set the path for database
            dwgPath = filePath;
            console.log(`File saved successfully: ${filePath}`);
          } catch (accessErr) {
            console.error("Network share access error:", {
              path: networkPath,
              error: accessErr.message,
              code: accessErr.code,
            });

            // Don't throw error, but log it and continue with null dwgPath
            dwgPath = null;
          }
        } catch (fileErr) {
          console.error("File processing error:", fileErr);
          // Continue with database insert even if file save fails
          dwgPath = null;
        }
      }

      // Proceed with database insert regardless of file save status
      const insertResult = await conn.execute(
        `INSERT INTO B00DB_ADM.MT400_PART_QUOTATION
         (QUO_NO, PART_NO, PART_NAME, PART_TYPE, REQ_DATE,
          REQ_BY, TEL, REQ_QTY, DW_PATH, FLAG_STATUS)
         VALUES 
         (:QUO_NO, :PART_NO, :PART_NAME, :PART_TYPE, TO_DATE(:REQ_DATE,'DD-MM-YY'),
          :REQ_BY, :TEL, :REQ_QTY, :DW_PATH, :FLAG_STATUS)`,
        {
          QUO_NO: { val: data.inqueryNumber },
          PART_NO: { val: part.drawingNumber },
          PART_NAME: { val: part.spec },
          PART_TYPE: { val: part.partType },
          REQ_DATE: { val: dayjs(data.requestDate).format("DD-MM-YY") },
          REQ_BY: { val: data.requester },
          TEL: { val: data.tel },
          REQ_QTY: { val: parseInt(part.qty, 10) },
          DW_PATH: { val: dwgPath },
          FLAG_STATUS: { val: 0 },
        },
        { autoCommit: false }
      );

      return {
        rowsAffected: insertResult.rowsAffected,
        drawingNumber: part.drawingNumber,
        fileSaved: dwgPath !== null,
      };
    });

    // Execute all inserts
    const results = await Promise.all(insertPromises);

    // Check results
    const totalAffected = results.reduce(
      (sum, res) => sum + res.rowsAffected,
      0
    );
    const fileResults = results.map((r) => ({
      drawingNumber: r.drawingNumber,
      fileSaved: r.fileSaved,
    }));

    if (totalAffected === data.parts.length) {
      await conn.commit();

      // เตรียมข้อมูลสำหรับส่ง mail (ไม่ต้องมี drawingFile)
      const mailData = {
        requestDate: dayjs(data.requestDate).format("YYYY-MM-DD"),
        inqueryNumber: data.inqueryNumber,
        requester: data.requester,
        tel: data.tel,
        parts: data.parts.map((part) => ({
          drawingNumber: part.drawingNumber,
          spec: part.spec,
          qty: part.qty,
          partType: part.partType,
          // ไม่ต้องใส่ drawingFile
        })),
      };

      try {
        const mailRes = await axios.post(
          `${process.env.API_URL_MAIL}/osc_request`,
          mailData
        );
        if (mailRes.status === 200) {
          result({
            status: 1,
            message: "Request processed and mail sent successfully",
            data: {
              inqueryNumber: data.inqueryNumber,
              partsSubmitted: totalAffected,
              fileResults: fileResults,
            },
          });
        } else {
          result({
            status: 0,
            message: "Request processed but failed to send mail",
            data: {
              inqueryNumber: data.inqueryNumber,
              partsSubmitted: totalAffected,
              fileResults: fileResults,
            },
          });
        }
      } catch (mailErr) {
        result({
          status: 0,
          message: `Request processed but mail error: ${mailErr.message}`,
          data: {
            inqueryNumber: data.inqueryNumber,
            partsSubmitted: totalAffected,
            fileResults: fileResults,
          },
        });
      }
    } else {
      await conn.rollback();
      result({
        status: 0,
        message: "Not all parts were processed successfully",
        data: {
          partsSubmitted: totalAffected,
          fileResults: fileResults,
        },
      });
    }
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (rollbackErr) {
        console.error("Rollback error:", rollbackErr);
      }
    }
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error in REQUEST_MODEL:`,
      err
    );
    result({
      status: 0,
      message: `Database error: ${err.message}`,
    });
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (closeErr) {
        console.error("Connection close error:", closeErr);
      }
    }
  }
};
const GET_PRICE_COMPARE_MODEL = async (data, result) => {
  let conn;
  let part_no = data.PART_NO ? data.PART_NO + "%" : "%"; // Default to all parts if not provided
  console.log(`Part number filter: ${part_no}`);

  try {
    conn = await oracledb.getConnection(oraConn.user400);

    const query = `
      SELECT
          OGI.QUO_NO,
          OGI.GQS_NO,
          OGI.PART_NO,
          OGI.PART_NAME,
          OGI.CUST_NAME,
          OGI.ISSUE_DATE,
          OGI.DW_PATH,
          OGI.RANK,
          OGI.VENDOR_CD,
          OGI.PRICE,
          OGI.LT,
          MT400.PRICE AS MT400_PRICE,
          MT400.LT AS MT400_LT
      FROM
          OSC_GQS_ISSUE OGI
      LEFT JOIN
          OSC_GQS_ISSUE MT400 ON OGI.PART_NO = MT400.PART_NO
          AND OGI.GQS_NO = MT400.GQS_NO
          AND MT400.VENDOR_CD = 'MT400'
      WHERE
          OGI.PRIORITY = '1'
          AND OGI.PART_NO LIKE :PART_NO
          AND NOT EXISTS (
              SELECT
                  1
              FROM
                  OSC_STD_PRICE OSP
              WHERE
                  OSP.PART_NO = OGI.PART_NO
                  AND OSP.PART_NAME = OGI.PART_NAME
                  AND OSP.QUO_NO = OGI.QUO_NO
                  AND OSP.GQS_NO = OGI.GQS_NO
          )
      ORDER BY
          OGI.PART_NAME,
          OGI.PRIORITY
    `;

    const res = await conn.execute(
      query,
      { PART_NO: { val: part_no, type: oracledb.STRING } },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // ดึง PART_NO ทั้งหมดไปเช็คใน stdPriceRows
    const partNoArr = res.rows.map((row) => row.PART_NO);
    const stdPriceRows = await chkStdPrice(partNoArr);

    // สร้าง Set สำหรับ PART_NO ที่มีใน stdPriceRows
    const stdPriceSet = new Set(stdPriceRows.map((row) => row.CD00163));

    // กรอง res.rows เอาเฉพาะ PART_NO ที่ไม่มีใน stdPriceRows
    const filteredRows = res.rows.filter(
      (row) => !stdPriceSet.has(row.PART_NO)
    );

    const compareData = filteredRows.map((row) => {
      return {
        QUO_NO: row.QUO_NO,
        GQS_NO: row.GQS_NO,
        PART_NO: row.PART_NO,
        PART_NAME: row.PART_NAME,
        CUST_NAME: row.CUST_NAME,
        ISSUE_DATE: row.ISSUE_DATE,
        DW_PATH: row.DW_PATH,
        RANK: row.RANK,
        PRICE_COMPARE: [
          { VENDOR: row.VENDOR_CD, PRICE: row.PRICE, LT: row.LT },
          {
            VENDOR: "MT400",
            PRICE: row.MT400_PRICE
              ? parseFloat(row.MT400_PRICE).toLocaleString()
              : null,
            LT: row.MT400_LT || null,
          },
        ],
      };
    });
    result(compareData);
  } catch (err) {
    console.error(
      `${dayjs().format(
        "YYYY-MM-DD HH:mm:ss"
      )} : Error in GET_PRICE_COMPARE_MODEL: ${err.message}`
    );
    result(new Error("Failed to retrieve price comparison data.")); // Pass error back to the callback
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (err) {
        console.error(
          `${dayjs().format(
            "YYYY-MM-DD HH:mm:ss"
          )} : Error closing Oracle connection: ${err.message}`
        );
      }
    }
  }
};

const chkStdPrice = async (partNoArr, result) => {
  // console.log(`Checking standard price for partNo: ${partNo}`);
  let conn;
  try {
    conn = await oracledb.getConnection(oraConn.schmeuc);
    const binds = {};
    const bindNames = partNoArr.map((pn, idx) => {
      const key = `p${idx}`;
      binds[key] = pn;
      return `:${key}`;
    });
    const inClause = bindNames.join(",");
    let res = await conn.execute(
      `SELECT CD00163
      FROM SCHM_C600_MTL.PW0920
      WHERE CD00106 = 'B90'
      AND CD00163 IN (${inClause})`,
      binds,
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return res.rows;
  } catch (err) {
    console.error(
      `${dayjs().format(
        "YYYY-MM-DD HH:mm:ss"
      )} : Error checking standard price: ${err.message}`
    );
    result({ status: 0, message: err.message });
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (err) {}
    }
  }
};

const REGISTER_PRICE_MODEL = async (data, result) => {
  console.log(data);
  let conn;
  let inspectRate = 1.05; // 5 % inspection rate
  try {
    conn = await oracledb.getConnection(oraConn.user400);

    // If data.items exists and is an array, handle multiple inserts
    const items = Array.isArray(data.items) ? data.items : [data];

    let totalInserted = 0;
    let mailData = [];

    for (const item of items) {
      // Sanitize price: remove commas and convert to number
      let cleanPrice = item.PRICE;
      if (typeof cleanPrice === "string") {
        cleanPrice = cleanPrice.replace(/,/g, "");
      }
      cleanPrice = parseFloat(cleanPrice);

      let res = await conn.execute(
        `INSERT INTO OSC_STD_PRICE
         (QUO_NO, GQS_NO, PART_NO, PART_NAME, PRICE, LT, VENDOR_CD, DW_PATH, RANK, CUST_NAME, INSP_RATE, DEF_PRICE)
         VALUES
         (:QUO_NO, :GQS_NO, :PART_NO, :PART_NAME, :PRICE, :LT, :VENDOR_CD, :DW_PATH, :RANK, :CUST_NAME, :INSP_RATE, :DEF_PRICE)`,
        {
          QUO_NO: { val: item.QUO_NO, type: oracledb.STRING },
          GQS_NO: { val: item.GQS_NO, type: oracledb.STRING },
          PART_NO: { val: item.PART_NO, type: oracledb.STRING },
          PART_NAME: { val: item.PART_NAME, type: oracledb.STRING },
          PRICE: {
            val: (cleanPrice * inspectRate).toFixed(2),
            type: oracledb.FLOAT,
          },
          LT: { val: item.LT ? Number(item.LT) : null, type: oracledb.NUMBER },
          VENDOR_CD: { val: item.VENDOR, type: oracledb.STRING },
          DW_PATH: { val: item.DW_PATH, type: oracledb.STRING },
          RANK: { val: item.RANK, type: oracledb.STRING },
          CUST_NAME: { val: item.CUST_NAME, type: oracledb.STRING },
          INSP_RATE: { val: inspectRate, type: oracledb.NUMBER },
          DEF_PRICE: { val: cleanPrice, type: oracledb.FLOAT },
        },
        { autoCommit: false }
      );
      totalInserted += res.rowsAffected;

      // Prepare mail data for each item
      mailData.push({
        date: dayjs().format("DD/MMM/YY"),
        requestQuotationDate: dayjs(item.ISSUE_DATE).format("DD-MMM-YY") || "",
        inquiryNumber: item.QUO_NO || "",
        dwgNo: item.PART_NO || "",
        specification: item.PART_NAME || "",
        qty: item.QTY ? String(item.QTY) : "",
        typeOrder: item.TYPE_ORDER || "",
        pricePerPiece: item.PRICE ? String(item.PRICE) : "",
        priceTotal: item.PRICE_TOTAL || "",
        amount: item.AMOUNT || "",
        lt: item.LT ? String(item.LT) : "",
      });
    }

    await conn.commit();

    if (totalInserted > 0) {
      // ส่ง mail หลัง commit สำเร็จ
      try {
        const mailRes = await axios.post(
          `${process.env.API_URL_MAIL}/osc_register_backlog`,
          mailData
        );
        if (mailRes.status === 200) {
          result({
            status: 1,
            message: `Inserted ${totalInserted} record(s) and sent mail successfully`,
          });
        } else {
          result({
            status: 0,
            message: `Inserted ${totalInserted} record(s) but failed to send mail`,
          });
        }
      } catch (mailErr) {
        result({
          status: 0,
          message: `Inserted ${totalInserted} record(s) but mail error: ${mailErr.message}`,
        });
      }
    } else {
      result({ status: 0, message: "No records inserted" });
    }
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (e) {}
    }
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
    result({ status: 0, message: err.message });
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (err) {}
    }
  }
};

const GET_BACKLOG_MODEL = async (result) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_BACKLOG`);
  await CHKMAT.GET_BASE_BACKLOG((res) => {
    if (res.status === 1) {
      // console.log("Backlog data retrieved successfully:", res.data);
      console.log("Backlog data retrieved successfully:");
      result({ status: 1, data: res.data });
    } else {
      console.error("Failed to retrieve backlog data:", res.message);
      result({ status: 0, message: res.message });
    }
  });
};

const REQ_QUO_MODEL = async (data, result) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_QUO`);
  let conn;
  let stDate = data.stDate;
  let endDate = data.endDate;
  console.log(`stDate: ${stDate}, endDate: ${endDate}`);
  try {
    conn = await oracledb.getConnection(oraConn.user400);
    let res = await conn.execute(
      `SELECT * FROM OSC_REQ_QUO WHERE 
      REQ_DT BETWEEN TO_DATE(:stDate,'DD-MON-YY') 
      AND TO_DATE(:endDate,'DD-MON-YY') + 1 ORDER BY REQ_DT DESC`,
      { stDate: data.stDate, endDate: data.endDate },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    result(res.rows);
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} : Error executing query: ${
        err.message
      }`
    );
  }
}

module.exports = {
  GET_QO_MODEL,
  GET_SUPPLIER_MODEL,
  SUBMIT_GQS_MODEL,
  ADD_PRICE_MODEL,
  GET_EXPORT_DATA_MODEL,
  GET_GQS_DATA_MODEL,
  REQUEST_MODEL,
  GET_PRICE_COMPARE_MODEL,
  REGISTER_PRICE_MODEL,
  GET_BACKLOG_MODEL,
  REQ_QUO_MODEL,
};
