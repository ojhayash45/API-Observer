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
    const { validateTargetUrl } = require("../utils/ssrfProtection");
    const target = await validateTargetUrl(finalUrl);
    const headers = Object.fromEntries(Object.entries(reqData.headers || {}).filter(
      ([name]) => !/^(host|connection|cookie|authorization|proxy-authorization|x-api-key|content-length|transfer-encoding)$/i.test(name)
    ));
    propagation.inject(context.active(), headers);

    const response = await axios({
      method: reqData.method,
      url: target.toString(),
      maxRedirects: 0,
      proxy: false,
      timeout: Number(process.env.REQUEST_TIMEOUT_MS || 12000),
      maxContentLength: Number(process.env.MAX_RESPONSE_SIZE_BYTES || 2097152),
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