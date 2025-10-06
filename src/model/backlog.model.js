require("dotenv").config();
const oracledb = require("oracledb");
const oraConn = require("../config/oracle.config");
oracledb.initOracleClient();

const GET_BASE_BACKLOG = async (result) => {
  console.log("Fetching base backlog...");
  let con;
  try {
    con = await oracledb.getConnection(oraConn.schmeuc);
    const res = await con.execute(
      `SELECT PV0006.HI00001 RECIEVE_DATE, PV0006.CD00120 CUSTOMER_CODE, PV0005.DH00044 PO, PV0006.NO00013 OI,
PV0006.CD10045 PART_NO, PV0006.DH00041 CUST_PART_NO, PV0006.HI00039 DRF,PV0006.HI00015 FPD, PV0006.SU00313 QTY,PV0006.CD00928 CAP_CD,
PV0005.KG00003 UNIT_PRICE,PV0005.KG00003 * PV0006.SU00313 TOTAL_PRICE
FROM SCHM_C600_MTL.PV0006 PV0006
LEFT JOIN SCHM_C600_MTL.PV0005 PV0005 ON
PV0006.NO00013 = PV0005.NO00013
WHERE PV0006.CD00928 IN ('CNC', ' ', 'V33I')  -- Most selective first
  AND (
    (PV0006.CD00106 = 'B90' 
     AND PV0006.DH00041 NOT LIKE 'PP%' 
     AND PV0006.DH00041 NOT LIKE 'PN%')
    OR PV0006.DH00041 LIKE 'PMGA%'
  )
ORDER BY PV0006.HI00015, PV0006.NO00013`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (res.rows.length > 0) {
      console.log(res.rows.length + " backlog records found.");
      //   console.log("Backlog data found:", res.rows);
      result({ status: 1, data: res.rows });
      return res.rows;
    } else {
      console.log("No backlog data found");
      result({ status: 0, message: "No backlog data found" });
    }
  } catch (err) {
    console.error("Error fetching backlog data:", err);
    result({ status: 0, message: err.message });
  } finally {
    if (con) {
      try {
        await con.close();
      } catch (err) {}
    }
  }
};

const GET_PROD_WIP = async (result) => {
  console.log("Fetching production WIP...");
  let con;
  try {
    con = await oracledb.getConnection(oraConn.dwuser);
    const res = await con.execute(
      `SELECT * FROM PRODUCTION_WIP_MT400 WHERE PRODUCT_TYPE = 'CNC'`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (res.rows.length > 0) {
      console.log(res.rows.length + " WIP records found.");
      result({ status: 1, data: res.rows });
      return res.rows;
    } else {
      console.log("No WIP data found");
      result({ status: 0, message: "No WIP data found" });
    }
  } catch (err) {
    console.error("Error fetching WIP data:", err);
    result({ status: 0, message: err.message });
  } finally {
    if (con) {
      try {
        await con.close();
      } catch (err) {}
    }
  }
};

const GET_STD_PART = async (result) => {
  console.log("Fetching standard parts...");
  let con;
  try {
    con = await oracledb.getConnection(oraConn.b40user);
    const res = await con.execute(
      `SELECT COSTING.CT_ID, COSTING.PART_NO, TRIM(COSTING.MAT_NAME) AS MAT_NAME, COSTING.PT_NAME, TRIM(COST_OT.OTHER_NAME) AS OTHER_NAME, COST_OT.QTY AS OTHER_QTY FROM MT400_PART_COSTING COSTING
LEFT JOIN MT400_PART_COST_OTHER COST_OT ON COSTING.CT_ID = COST_OT.CT_ID
WHERE COSTING.PT_NAME IS NOT NULL AND COSTING.PT_NAME <> 'PMK35'`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (res.rows.length > 0) {
      console.log(res.rows.length + " standard part records found.");
      result({ status: 1, data: res.rows });
      return res.rows;
    } else {
      console.log("No standard part data found");
      result({ status: 0, message: "No standard part data found" });
    }
  } catch (err) {
    console.error("Error fetching standard part data:", err);
    result({ status: 0, message: err.message });
  } finally {
    if (con) {
      try {
        await con.close();
      } catch (err) {}
    }
  }
};

const GET_WOS_LOG = async (result) => {
  console.log("Fetching WOS log...");
  let con;
  try {
    con = await oracledb.getConnection(oraConn.b40user);
    const res = await con.execute(`SELECT * FROM MT400_PART_WOSLOG`, [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    if (res.rows.length > 0) {
      console.log(res.rows.length + " WOS log records found.");
      result({ status: 1, data: res.rows });
      return res.rows;
    } else {
      console.log("No WOS log data found");
      result({ status: 0, message: "No WOS log data found" });
    }
  } catch (err) {
    console.error("Error fetching WOS log data:", err);
    result({ status: 0, message: err.message });
  } finally {
    if (con) {
      try {
        await con.close();
      } catch (err) {}
    }
  }
};

const GET_MAT_LIST = async (result) => {
  console.log("Fetching material list...");
  let con;
  try {
    con = await oracledb.getConnection(oraConn.schmeuc);
    const res = await con.execute(
      `SELECT MV0008.CD00059 CCC,MV0008.CD00042A ACC,MV0008.CD05185 MAT_NAME, MV0008.SU00355 QTY,MV0008.SU00352 BACKLOG
FROM SCHM_C600_MTL.MV0008 MV0008 
WHERE MV0008.CD00059 = '40MM' AND MV0008.CD00042A = '612Z1' AND (MV0008.SU00355 <> 0 OR MV0008.SU00352 <> 0)`,
      [],
      {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
      }
    );
    if (res.rows.length > 0) {
      console.log(res.rows.length + " material records found.");
      result({ status: 1, data: res.rows });
      return res.rows;
    } else {
      console.log("No material data found");
      result({ status: 0, message: "No material data found" });
    }
  } catch (err) {
    console.error("Error fetching material data:", err);
    result({ status: 0, message: err.message });
  } finally {
    if (con) {
      try {
        await con.close();
      } catch (err) {}
    }
  }
};
const GET_BACKLOG_OUTSIDE = async (result) => {
  console.log("Fetching outside backlog...");
  let con;
  try {
    con = await oracledb.getConnection(oraConn.dwuser);
    const res = await con.execute(
      `WITH filtered_invoices AS
  (
  -- Pre-filter invoices to reduce join complexity
  SELECT DISTINCT pono,
    partno,
    inv_no,
    etd
  FROM mat_recv_invoice
  WHERE inv_date >= SYSDATE - 30
  AND NOT EXISTS
    (SELECT 1
    FROM mv0039@spirits_link rcv
    WHERE rcv.id00003 = 'A0'
    AND rcv.NO30902   = mat_recv_invoice.inv_no
    AND rcv.NO00011   = mat_recv_invoice.pono
    AND rcv.CD05185   = mat_recv_invoice.partno
    )
  )
SELECT mb.CCC,
  mb.PONO,
  mb.PARTNO,
  mb.SPECENG,
  mb.VNDNAME,
  mb.VNDCD,
  mb.ACC,
  mb.ORDERDTE,
  mb.ORDERQTY,
  mb.UNITPRICE,
  mb.CURRCD,
  mb.RDDT,
  mb.PDQTY,
  mb.PDDT,
  SUBSTR(mb.BUYERREMARK, 1, 9) CUST_PO,
  mb.BUYERREMARK,
  mb.POLT,
  mb.BUYERNAME,
  mb.BUYERCD,
  fi.INV_NO,
  fi.ETD,
  -- Business logic columns
  CASE
    WHEN mb.RDDT < SYSDATE
    THEN 'Over due'
    WHEN mb.RDDT IS NULL
    THEN 'RDDT IS NULL'
    ELSE 'Not overdue'
  END AS DELIVERY_STATUS,
  CASE
    WHEN mb.PDDT IS NOT NULL
    THEN 'Answer'
    ELSE 'Not answer'
  END AS RESPONSE_STATUS,
  -- Days overdue calculation
  CASE
    WHEN mb.RDDT IS NOT NULL
    AND mb.RDDT   < SYSDATE
    THEN TRUNC(SYSDATE - mb.RDDT)
    ELSE 0
  END AS DAYS_OVERDUE,
  -- Short lead time
  CASE
    WHEN (mb.RDDT - mb.ORDERDTE) * 0.745 > MB.POLT
    THEN 'COVER LT'
    ELSE 'SHORT LT'
  END AS POLT_STATUS,
  -- Status
  CASE
    WHEN mb.RDDT < SYSDATE
    THEN 'Over due'
    WHEN mb.RDDT IS NULL
    THEN 'RDDT IS NULL'
    ELSE 'Not overdue'
  END || ' - ' || CASE
    WHEN mb.PDDT IS NOT NULL
    THEN 'Answer'
    ELSE 'Not answer'
  END AS STATUS
FROM MATERIALBACKLOG mb
LEFT JOIN filtered_invoices fi
ON mb.PONO    = fi.pono
AND mb.PARTNO = fi.partno
WHERE mb.VNDCD LIKE 'T%'
AND mb.CCC = '40MM'
--AND mb.PARTNO LIKE 'DWG%'
ORDER BY mb.ORDERDTE DESC, -- เรียงตามวันสั่งล่าสุด
  CASE
    WHEN mb.RDDT < SYSDATE
    THEN 1
    ELSE 2
  END, -- เกินกำหนดขึ้นบน
  mb.VNDCD`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (res.rows.length > 0) {
      console.log(res.rows.length + " outside backlog records found.");
      result({ status: 1, data: res.rows });
      return res.rows;
    } else {
      console.log("No outside backlog data found");
      result({ status: 0, message: "No outside backlog data found" });
    }
  } catch (err) {
    console.error("Error fetching outside backlog data:", err);
    result({ status: 0, message: err.message });
  } finally {
    if (con) {
      try {
        await con.close();
      } catch (err) {}
    }
  }
};

module.exports = {
  GET_BASE_BACKLOG,
  GET_PROD_WIP,
  GET_STD_PART,
  GET_MAT_LIST,
  GET_WOS_LOG,
  GET_BACKLOG_OUTSIDE,
};
