UninitDevice();

var nooffinger = "1";
var isInit = 0;
var delayInMilliseconds = 100;

function GetInfo() {
  var connectedDvc = "MFS500";
  DisabledButton(true);

  var res = GetMorFinAuthInfo(connectedDvc, $("#txtClientKey").val());

  if (res.httpStaus) {
    if (document.getElementById("txtStatus")) {
      document.getElementById("txtStatus").value =
        "ErrorCode: " +
        res.data.ErrorCode +
        " ErrorDescription: " +
        res.data.ErrorDescription;
    }
    if (res.data.ErrorCode == "0") {
      isInit = 1;
    }
  } else {
    alert(res.err);
  }

  DisabledButton(false);
  return false;
}

function CheckDevice() {
  if (document.getElementById("txtStatus"))
    document.getElementById("txtStatus").value = "";
  DisabledButton(true);

  var res = IsDeviceConnected("MFS500");

  if (res.httpStaus) {
    if (document.getElementById("txtStatus")) {
      document.getElementById("txtStatus").value =
        "ErrorCode: " +
        res.data.ErrorCode +
        " ErrorDescription: " +
        res.data.ErrorDescription;
    }
  } else {
    alert(res.err);
  }

  DisabledButton(false);
  return false;
}

function Init() {
  var clientKey = $("#txtClientKey").val();
  var res = InitDevice("MFS500", clientKey);

  if (res.httpStaus) {
    isInit = 1;
    if (document.getElementById("txtStatus")) {
      document.getElementById("txtStatus").value =
        "ErrorCode: " +
        res.data.ErrorCode +
        " ErrorDescription: " +
        res.data.ErrorDescription;
    }
  } else {
    alert(res.err);
  }
  return false;
}

function Uninit() {
  DisabledButton(true);
  var res = UninitDevice();

  if (res.httpStaus) {
    isInit = 0;
    if (document.getElementById("txtStatus")) {
      document.getElementById("txtStatus").value =
        "ErrorCode: " +
        res.data.ErrorCode +
        " ErrorDescription: " +
        res.data.ErrorDescription;
    }

    document.getElementById("imgFinger").src = "";
    document.getElementById("txtClientKey").value = "";
    document.getElementById("txtProbTemplate").value = "";
    document.getElementById("ddlTemplateFormat").value = "0";
    document.getElementById("ddlImageFormat").value = "0";
  } else {
    alert(res.err);
  }

  DisabledButton(false);
  return false;
}

function StopCapture() {
  var res = StopCaptured();
  if (res.httpStaus && document.getElementById("txtStatus")) {
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
  }
  return false;
}

function CaptureAndMatch() {
  try {
    var msg = document.getElementById("fingerprint_message");
    msg.innerHTML = "Initializing device...";
    msg.style.color = "blue";

    DisabledButton(true);
    document.getElementById("imgFinger").src = "";

    if (!validate()) {
      DisabledButton(false);
      return;
    }

    if (isInit != 1) {
      var initRes = InitDevice("MFS500", $("#txtClientKey").val());
      if (!initRes.httpStaus || initRes.data.ErrorCode != "0") {
        alert("Device initialization failed");
        DisabledButton(false);
        return;
      }
      isInit = 1;
    }

    msg.innerHTML = "Place your finger on the scanner";
    msg.style.color = "red";

    setTimeout(function () {
      var quality = $("#txtQuality").val();
      var timeout = $("#txtTimeout").val();

      var res = CaptureFinger(quality, timeout);

      if (!res.httpStaus || res.data.ErrorCode != "0") {
        alert("Capture failed");
        DisabledButton(false);
        return;
      }

      document.getElementById("imgFinger").src =
        "data:image/bmp;base64," + res.data.BitmapData;

      var userTemplate = document.getElementById("txtUserTemplate").value;
      var userCode = $("#txtUsercode").val();
      var compCode = $("#ddlCompanies").val();

      if (!userTemplate || !userCode || !compCode) {
        alert("Select company and user first");
        DisabledButton(false);
        return;
      }

      var tmpFormat = $("#ddlTemplateFormat").val();
      if (tmpFormat == "0") {
        alert("Select template format");
        DisabledButton(false);
        return;
      }

      var matchRes = MatchFinger(quality, timeout, userTemplate, tmpFormat - 1);

      if (matchRes.httpStaus && matchRes.data.Status) {
        msg.innerHTML = "Finger matched successfully!";
        msg.style.color = "green";
        loadERPUrl(userCode, compCode);
      } else {
        alert("Fingerprint not matched");
      }

      DisabledButton(false);
    }, delayInMilliseconds);
  } catch (e) {
    alert(e);
    DisabledButton(false);
  }
}

function loadERPUrl(userCode, compCode) {
  var xhr = new XMLHttpRequest();
  xhr.open("GET", "http://localhost:3005/config/erp_url", true);
  xhr.onreadystatechange = function () {
    if (xhr.readyState == 4 && xhr.status == 200) {
      var data = JSON.parse(xhr.responseText);
      if (data.success) {
        var url = decodeURIComponent(data.erp_url);
        url = url.replace(
          "<environment_details>",
          "usercode=" +
            encodeURIComponent(userCode) +
            "&compcode=" +
            encodeURIComponent(compCode),
        );
        window.location.href = url;
      } else {
        alert("Failed to load ERP URL");
      }
    }
  };
  xhr.send();
}

function validate() {
  var quality = $("#txtQuality").val();
  var timeout = $("#txtTimeout").val();

  if (quality == "" || timeout == "") return false;
  if (quality < 1 || quality > 100) return false;
  if (timeout < 5) return false;

  return true;
}

function DisabledButton(isDisabled) {
  $("#btnInfo").prop("disabled", isDisabled);
  $("#btnCapture").prop("disabled", isDisabled);
  $("#btnGetImage").prop("disabled", isDisabled);
  $("#btnCheckDevice").prop("disabled", isDisabled);
  $("#btnGetSupportedDevice").prop("disabled", isDisabled);
  $("#btnGetConnctedDevice").prop("disabled", isDisabled);
  $("#btnUnInit").prop("disabled", isDisabled);
  $("#btnCaptureAndMatch").prop("disabled", isDisabled);
}
