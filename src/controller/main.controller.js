const dayjs = require("dayjs");
const MAIN_MODEL = require("../model/main.model");
const BACKLOG_MODEL = require("../model/backlog.model");
const fs = require("fs");
const { exec } = require("child_process");
const util = require("util");
const execPromise = util.promisify(exec);

// Add this customer mapping object at the top of the file with other constants
const CUSTOMER_CODE_MAPPING = {
  5650: "MT600",
  "65A0": "MT600",
  5610: "MT600",
  4540: "MT400",
  "86TK": "MT800",
  "86DD": "MT800",
  "86KC": "MT800",
  "61CM": "MT600",
  YM50: "MT600",
  "81KM": "MT800",
  "65P0": "MT600",
  "516M": "MT600",
  4520: "MT400",
  "718M": "MT700",
  "619M": "MT600",
  "81TM": "MT800",
  "40PM": "MT400",
  K0748: "SMC",
  "61PM": "MT600",
  6900: "MT600",
  2530: "MT200",
  5600: "MT600",
  "51AM": "MT600",
  PA1M: "MT900",
  3570: "MT300",
  PA50: "MT900",
  5620: "MT600",
  3550: "MT300",
  "91B0": "MTE10",
  JM50: "MT700",
  5400: "MT600",
  7700: "MT700",
  "6B00": "MT600",
  6650: "MT600",
  "86PW": "MT800",
  "15C0": "MT100",
  1550: "MT100",
  7800: "MT700",
};

exports.GET_QO = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_QO`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.GET_QO_MODEL(data, (result) => {
        if (Object.keys(result).length === 0) {
          res.status(204).send("Not Found");
        } else {
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_QO: ${err}`);
    res.status(500).send("Internal Server Error");
  }
};

exports.GET_SUPPLIER = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_SUPPLIER`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.GET_SUPPLIER_MODEL(data, (result) => {
        if (Object.keys(result).length === 0) {
          res.status(204).send("Not Found");
        } else {
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_PATTERN: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.SUBMIT_GQS = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : SUBMIT_GQS`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.SUBMIT_GQS_MODEL(data, (result) => {
        if (result.status === 0) {
          res.status(400).send(result.message);
          console.log(result);
        } else {
          console.log(result);
          res.status(200).send(result.message);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At SUBMIT_GQS: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.GET_EXPORT_DATA = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_EXPORT_DATA`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.GET_EXPORT_DATA_MODEL(data, (result) => {
        if (Object.keys(result).length === 0) {
          res.status(204).send("Not Found");
        } else {
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_EXPORT_DATA: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.GET_GQS_DATA = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_GQS_DATA`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.GET_GQS_DATA_MODEL(data, (result) => {
        if (Object.keys(result).length === 0) {
          res.status(204).send("Not Found");
        } else {
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_GQS_DATA: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.ADD_PRICE = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : ADD_PRICE`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.ADD_PRICE_MODEL(data, (result) => {
        if (result.status === 0) {
          res.status(400).send(result.message);
          console.log(result);
        } else {
          console.log(result);
          res.status(200).send(result.message);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At ADD_PRICE: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.VIEW_FILE = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : VIEW_FILE`);
  let filePath = req.body.filePath;

  if (!filePath) {
    return res.status(400).send("Bad Request: filePath is required");
  }

  // Ensure UNC path format
  if (!filePath.startsWith("\\\\")) {
    filePath = `\\\\${filePath.replace(/^\\+/, "")}`;
  }

  try {
    console.log("Attempting to read file from:", filePath);
    const data = await fs.promises.readFile(filePath);

    // Get filename and encode it for Content-Disposition header
    const fileName = filePath.split("\\").pop();
    const encodedFileName = encodeURIComponent(fileName)
      .replace(/['()]/g, escape) // Escape parentheses
      .replace(/\*/g, "%2A")
      .replace(/%20/g, "+");

    // Set appropriate headers with encoded filename
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename*=UTF-8''${encodedFileName}`
    );
    res.setHeader("Cache-Control", "public, max-age=0");

    // Send file data
    res.send(data);
  } catch (err) {
    console.error("File access error:", {
      code: err.code,
      message: err.message,
      path: filePath,
    });

    if (err.code === "ENOENT") {
      return res.status(404).send("File not found");
    } else if (err.code === "EACCES") {
      return res.status(403).send("Access denied");
    }

    return res.status(500).send("Unable to read file");
  }
};

exports.REQUEST = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : REQUEST`);

  try {
    // Get form data
    const { requestDate, inqueryNumber, requester, tel } = req.body;
    let parts;

    // Handle parts data whether it's a string or already an object
    try {
      parts =
        typeof req.body.parts === "string"
          ? JSON.parse(req.body.parts)
          : req.body.parts;
    } catch (parseError) {
      console.error("Parts parsing error:", parseError);
      return res.status(400).json({
        status: 0,
        message: "Invalid parts data format",
      });
    }

    // Validate required fields
    if (
      !requestDate ||
      !inqueryNumber ||
      !requester ||
      !tel ||
      !Array.isArray(parts)
    ) {
      return res.status(400).json({
        status: 0,
        message: "Missing required fields",
      });
    }

    // Validate each part in the array
    for (const part of parts) {
      if (!part.drawingNumber || !part.spec || !part.qty || !part.partType) {
        return res.status(400).json({
          status: 0,
          message: "Missing required part information",
        });
      }
    }

    const requestData = {
      requestDate,
      inqueryNumber,
      requester,
      tel,
      parts,
    };

    // Send to model
    await MAIN_MODEL.REQUEST_MODEL(requestData, (result) => {
      if (result.status === 0) {
        return res.status(400).json({
          status: 0,
          message: result.message,
        });
      } else {
        return res.status(200).json({
          status: 1,
          message: "Request submitted successfully",
          data: result,
        });
      }
    });
  } catch (err) {
    console.error(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At REQUEST: ${err}`
    );
    return res.status(500).json({
      status: 0,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.GET_PRICE_COMPARE = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_PRICE_COMPARE`);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.GET_PRICE_COMPARE_MODEL(data, (result) => {
        if (Object.keys(result).length === 0) {
          res.status(204).send("Not Found");
        } else {
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_PRICE_COMPARE: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.REGISTER_PRICE = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : REGISTER_PRICE`);
  // console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.REGISTER_PRICE_MODEL(data, (result) => {
        if (result.status === 0) {
          res.status(400).send(result.message);
          console.log(result);
        } else {
          console.log(result);
          res.status(200).send(result.message);
        }
      });
    }
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At REGISTER_PRICE: ${err}`
    );
    res.status(500).send("Internal Server Error");
  }
};

exports.GET_BACKLOG = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_BACKLOG`);
  try {
    // Helper function to handle model responses
    const getModelData = async (modelFunction, errorMessage) => {
      const result = await modelFunction((result) => {
        if (result.status === 0) {
          throw new Error(`${errorMessage}: ${result.message}`);
        }
        return result.data;
      });
      return result;
    };

    // Get all required data with better error handling
    const [baseBacklog, stdPart, wosLog, prodWip, matList] = await Promise.all([
      getModelData(
        BACKLOG_MODEL.GET_BASE_BACKLOG,
        "Error getting base backlog"
      ),
      getModelData(BACKLOG_MODEL.GET_STD_PART, "Error getting standard parts"),
      getModelData(BACKLOG_MODEL.GET_WOS_LOG, "Error getting WOS log"),
      getModelData(BACKLOG_MODEL.GET_PROD_WIP, "Error getting production WIP"),
      getModelData(BACKLOG_MODEL.GET_MAT_LIST, "Error getting material list"),
    ]);

    // Process backlog data
    const backlogNoOutside = baseBacklog
      .filter((backlogItem) =>
        stdPart.some((part) => part.PART_NO === backlogItem.PART_NO)
      )
      .map((backlogItem) => {
        const matchingParts = stdPart.filter(
          (part) => part.PART_NO === backlogItem.PART_NO
        );
        const firstMatch = matchingParts[0];
        const otherArray = matchingParts.map((part) => ({
          OTHER_NAME: part.OTHER_NAME,
          OTHER_QTY: part.OTHER_QTY,
        }));
        const wosMatch = wosLog.find((wos) => wos.PO_NO === backlogItem.PO);

        return {
          ...backlogItem,
          CT_ID: firstMatch.CT_ID,
          MAT_NAME: firstMatch.MAT_NAME || "",
          PT_NAME: firstMatch.PT_NAME || "",
          OTHER: otherArray,
          WOS: wosMatch ? true : false,
          LOT_NO: wosMatch ? wosMatch.LOT_NO : null,
          CUST_NAME:
            CUSTOMER_CODE_MAPPING[backlogItem.CUSTOMER_CODE] || "Unknown",
        };
      })
      .filter((backlogItem) => {
        if (!backlogItem.LOT_NO) return true;
        const wipMatch = prodWip.find(
          (wip) => wip.LOTNO === backlogItem.LOT_NO
        );
        return !wipMatch || wipMatch.WIP_PROCESS_NAME === "Input";
      });

    const materialSummary = sumMaterialByName(backlogNoOutside);
    const toolingSummary = sumOtherByName(backlogNoOutside);

    console.log("Final Backlog.length:", backlogNoOutside.length);

    res.status(200).send({
      backlogNoOutside,
      materialSummary,
      toolingSummary,
      matList,
    });
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_BACKLOG: ${err}`
    );
    res.status(err.status || 500).json({
      status: 0,
      message: err.message || "Internal Server Error",
    });
  }
};

function sumMaterialByName(backlogNoOutside) {
  // ใช้ reduce เพื่อ group by MAT_NAME และ sum QTY
  const materialSummary = backlogNoOutside.reduce((acc, item) => {
    const matName = item.MAT_NAME;
    const qty = item.QTY;

    // ถ้ามี MAT_NAME นี้แล้ว ให้รวม QTY
    if (acc[matName]) {
      acc[matName] += qty;
    } else {
      // ถ้ายังไม่มี ให้สร้างใหม่
      acc[matName] = qty;
    }

    return acc;
  }, {});

  return materialSummary;
}
function sumOtherByName(backlogNoOutside) {
  const otherSummary = backlogNoOutside.reduce((acc, item) => {
    // ตรวจสอบว่ามี OTHER array หรือไม่
    if (item.OTHER && Array.isArray(item.OTHER)) {
      // วน loop ผ่าน OTHER array ในแต่ละ item
      item.OTHER.forEach((otherItem) => {
        const otherName = otherItem.OTHER_NAME;
        const otherQty = otherItem.OTHER_QTY;

        // ถ้ามี OTHER_NAME นี้แล้ว ให้รวม OTHER_QTY
        if (acc[otherName]) {
          acc[otherName] += otherQty;
        } else {
          // ถ้ายังไม่มี ให้สร้างใหม่
          acc[otherName] = otherQty;
        }
      });
    }

    return acc;
  }, {});

  return otherSummary;
}

exports.GET_BACKLOG_OUTSIDE = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : GET_BACKLOG_OUTSIDE`);
  try {
    // Helper function to handle model responses
    const getModelData = async (modelFunction, errorMessage) => {
      const result = await modelFunction((result) => {
        if (result.status === 0) {
          throw new Error(`${errorMessage}: ${result.message}`);
        }
        return result.data;
      });
      return result;
    };

    let backlogOutside = await getModelData(
      BACKLOG_MODEL.GET_BACKLOG_OUTSIDE,
      "Error getting outside backlog"
    );

    // Group by PONO and restructure data
    const groupedBacklog = backlogOutside.reduce((acc, current) => {
      // If this PONO doesn't exist in accumulator yet
      if (!acc[current.PONO]) {
        // Create new entry with base data, removing PDDT and PDQTY
        const { PDDT, PDQTY, ...baseData } = current;
        acc[current.PONO] = {
          ...baseData,
          PARTIAL: [
            {
              PDDT: PDDT,
              PDQTY: PDQTY,
            },
          ],
        };
      } else {
        // Add PDDT and PDQTY to PARTIAL array
        acc[current.PONO].PARTIAL.push({
          PDDT: current.PDDT,
          PDQTY: current.PDQTY,
        });

        // Sort PARTIAL array by PDDT (null values last)
        acc[current.PONO].PARTIAL.sort((a, b) => {
          if (!a.PDDT) return 1;
          if (!b.PDDT) return -1;
          return new Date(a.PDDT) - new Date(b.PDDT);
        });
      }
      return acc;
    }, {});

    // Convert back to array
    const formattedBacklog = Object.values(groupedBacklog);

    res.status(200).send(formattedBacklog);
  } catch (err) {
    console.log(
      `${dayjs().format("YYYY-MM-DD HH:mm:ss")} At GET_BACKLOG_OUTSIDE: ${err}`
    );
    res.status(err.status || 500).json({
      status: 0,
      message: err.message || "Internal Server Error",
    });
  }
};

exports.REQ_QUO = async (req, res) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : REQ_QUO`);
  console.log(req.body);
  try {
    let data = req.body;
    if (Object.keys(data).length === 0) {
      res.status(400).send("Bad Request");
    } else {
      await MAIN_MODEL.REQ_QUO_MODEL(data, (result) => {
        if (result.status === 0) {
          res.status(400).send(result);
          console.log(result);
        } else {
          console.log(result);
          res.status(200).send(result);
        }
      });
    }
  } catch (err) {
    console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} At REQ_QUO: ${err}`);
    res.status(500).send("Internal Server Error");
  }
};
