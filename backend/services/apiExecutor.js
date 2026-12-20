const axios = require("axios");
const { context, propagation } = require("@opentelemetry/api");

// ✅ Replace environment variables
const replaceVariables = (url, variables) => {
  let finalUrl = url;

  for (let key in variables) {
    const value = variables[key];
    finalUrl = finalUrl.replace(`{{${key}}}`, value);
  }

  return finalUrl;
};

// ✅ Execute API
const executeApi = async (reqData, envVars = {}) => {
  const start = Date.now();

  try {
    const finalUrl = replaceVariables(reqData.url, envVars);
    const headers = { ...(reqData.headers || {}) };
    propagation.inject(context.active(), headers);

    const response = await axios({
      method: reqData.method,
      url: finalUrl,
      headers,
      params: reqData.queryParams,
      data: reqData.body,
    });

    const duration = Date.now() - start;

    return {
      success: true,
      data: response.data,
      status: response.status,
      time: duration
    };

  } catch (error) {
    return {
      success: false,
      error: error.message,
      status: error.response?.status,
      errorCode: error.code || null,
    };
  }
};

// ✅ Retry Logic (ADD THIS)
// const executeWithRetry = async (reqData, retries = 3) => {
//   for (let i = 0; i < retries; i++) {
//     const result = await executeApi(reqData);

//     if (result.success) return result;
//   }

//   return { success: false, error: "Failed after retries" };
// };
const executeWithRetry = async (reqData, envVars = {}, retries = 3) => {
  for (let i = 0; i < retries; i++) {
    const result = await executeApi(reqData, envVars);

    if (result.success) return result;
  }

  return { success: false, error: "Failed after retries" };
};

// ✅ EXPORT BOTH (IMPORTANT CHANGE)
module.exports = {
  executeApi,
  executeWithRetry
};