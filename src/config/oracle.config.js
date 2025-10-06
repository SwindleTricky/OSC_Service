require("dotenv").config();

module.exports = {
    b40user: {
        user: process.env.B40USER,
        password: process.env.B40PASS,
        connectString: process.env.B40CONN
    },
    user400:{
        user: process.env.USER400,
        password: process.env.PASS400,
        connectString: process.env.CONN400
    },
    dwuser:{
        user: process.env.DWUSER,
        password: process.env.DWPASS,
        connectString: process.env.DWCONN
    },
    schmeuc:{
        user: process.env.SCHM_EUC_MTL_USER,
        password: process.env.SCHM_EUC_MTL_PASS,
        connectString: process.env.SCHM_EUC_MTL_CONN
    }
}