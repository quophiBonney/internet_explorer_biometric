var uri = "http://localhost:3005/morfinauth/"; // Base URL

function GetMorFinAuthInfo(connectedDvc, clientKey) {
  return PostMorFinAuthClient(
    "info",
    JSON.stringify({
      ConnectedDvc: connectedDvc,
      ClientKey: clientKey,
    }),
  );
}

function IsDeviceConnected(connectedDvc) {
  return PostMorFinAuthClient(
    "checkdevice",
    JSON.stringify({
      ConnectedDvc: connectedDvc,
    }),
  );
}

function InitDevice(connectedDvc, clientKey) {
  return PostMorFinAuthClient(
    "initdevice",
    JSON.stringify({
      ConnectedDvc: connectedDvc,
      ClientKey: clientKey,
    }),
  );
}

function UninitDevice() {
  return PostMorFinAuthClient("uninitdevice", "", 0);
}

function GetSupportedDeviceList() {
  return PostMorFinAuthClient("supporteddevicelist", "", 0);
}

function GetConnectedDeviceList() {
  return PostMorFinAuthClient("connecteddevicelist", "", 0);
}

function GetMorFinAuthKeyInfo(key) {
  return PostMorFinAuthClient(
    "keyinfo",
    JSON.stringify({
      Key: key,
    }),
  );
}

function CaptureFinger(quality, timeout) {
  return PostMorFinAuthClient(
    "capture",
    JSON.stringify({
      Quality: quality,
      TimeOut: timeout,
    }),
  );
}

function VerifyFinger(ProbFMR, GalleryFMR, tmpFormat) {
  return PostMorFinAuthClient(
    "verify",
    JSON.stringify({
      ProbTemplate: ProbFMR,
      GalleryTemplate: GalleryFMR,
      TmpFormat: tmpFormat,
    }),
  );
}

function MatchFinger(quality, timeout, GalleryFMR, tmpFormat) {
  return PostMorFinAuthClient(
    "match",
    JSON.stringify({
      Quality: quality,
      TimeOut: timeout,
      GalleryTemplate: GalleryFMR,
      TmpFormat: tmpFormat,
    }),
  );
}

function GetImage(imgformat) {
  return PostMorFinAuthClient(
    "getimage",
    JSON.stringify({
      ImgFormat: imgformat,
    }),
  );
}

function GetTemplate(tmpFormat) {
  return PostMorFinAuthClient(
    "gettemplate",
    JSON.stringify({
      TmpFormat: tmpFormat,
    }),
  );
}

function PostMorFinAuthClient(method, jsonData, isBodyAvailable) {
  var res = {
    httpStaus: false,
    ErrorCode: 1,
    Message: "Request failed",
    data: null,
  };

  $.support.cors = true;

  $.ajax({
    type: "POST",
    async: false,
    crossDomain: true,
    url: uri + method,
    contentType: "application/json; charset=utf-8",
    data: isBodyAvailable === 0 ? "" : jsonData,
    dataType: "json",
    processData: false,
    success: function (data) {
      res.httpStaus = true;
      res.ErrorCode = data && data.ErrorCode !== undefined ? data.ErrorCode : 0;
      res.Message = data && data.Message ? data.Message : "Success";
      res.data = data;
    },
    error: function (jqXHR, ajaxOptions, thrownError) {
      res.httpStaus = false;
      res.ErrorCode = -1;
      res.Message = getHttpError(jqXHR, thrownError);
      res.data = null;
    },
  });

  return res;
}

function GetMorFinAuthClient(method) {
  var res = {
    httpStaus: false,
    ErrorCode: 1,
    Message: "Request failed",
    data: null,
  };

  $.support.cors = true;

  $.ajax({
    type: "GET",
    async: false,
    crossDomain: true,
    url: uri + method,
    contentType: "application/json; charset=utf-8",
    processData: false,
    success: function (data) {
      res.httpStaus = true;
      res.ErrorCode = data && data.ErrorCode !== undefined ? data.ErrorCode : 0;
      res.Message = data && data.Message ? data.Message : "Success";
      res.data = data;
    },
    error: function (jqXHR, ajaxOptions, thrownError) {
      res.httpStaus = false;
      res.ErrorCode = -1;
      res.Message = getHttpError(jqXHR, thrownError);
      res.data = null;
    },
  });

  return res;
}

function getHttpError(jqXHR, thrownError) {
  if (jqXHR.status === 0) return "Service Unavailable";
  if (jqXHR.status === 404) return "Requested page not found";
  if (jqXHR.status === 500) return "Internal Server Error";
  if (thrownError === "parsererror") return "Requested JSON parse failed";
  if (thrownError === "timeout") return "Time out error";
  if (thrownError === "abort") return "Ajax request aborted";

  return "Unhandled Error";
}
