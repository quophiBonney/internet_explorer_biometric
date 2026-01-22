var nooffinger = "1";
var isInit = 0;
var delayInMilliseconds = 100;
var isCompaniesLoaded = false;
var isUsersLoaded = false;
var check = true;

function GetInfo() {
  document.getElementById("imgFinger").src = "";
  document.getElementById("txtStatus").value = "";
  document.getElementById("txtImageInfo").value = "";
  document.getElementById("txtIsoTemplate").value = "";
  document.getElementById("txtIsoImage").value = "";
  var connectedDvc = "MFS500";
  DisabledButton(true);
  var res = GetMorFinAuthInfo(connectedDvc, $("#txtClientKey").val());
  if (res.httpStaus) {
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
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
  document.getElementById("txtStatus").value = "";
  document.getElementById("txtImageInfo").value = "";
  document.getElementById("txtIsoTemplate").value = "";
  var connectedDvc = "MFS500";
  DisabledButton(true);
  var res = IsDeviceConnected(connectedDvc);
  if (res.httpStaus) {
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
  } else {
    alert(res.err);
  }
  DisabledButton(false);
  return false;
}

function Init() {
  var clientKey = $("#txtClientKey").val();
  var connectedDvcIndex = $("#cmbConnectedDvc").val();
  var connectedDvc = $("#cmbConnectedDvc option:selected").text();
  if (connectedDvcIndex == "-1" || connectedDvcIndex == null) {
    alert("Please Select Connected Device");
    return true;
  }
  var res = InitDevice(connectedDvc, clientKey);
  if (res.httpStaus) {
    isInit = 1;
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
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
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
    document.getElementById("imgFinger").src = "";
    document.getElementById("txtClientKey").value = "";
    document.getElementById("txtImageInfo").value = "";
    document.getElementById("txtIsoTemplate").value = "";
    document.getElementById("txtIsoImage").value = "";
    document.getElementById("ddlTemplateFormat").value = "0";
    document.getElementById("ddlImageFormat").value = "0";
  } else {
    alert(res.err);
  }
  DisabledButton(false);
  return false;
}

function StopCapture() {
  var res;
  res = StopCaptured();
  if (res.httpStaus) {
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
  } else {
    alert(res.err);
  }
  return false;
}

function GetSupportedDevice() {
  DisabledButton(true);
  var res = GetSupportedDeviceList();
  if (res.httpStaus) {
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
  } else {
    alert(res.err);
  }
  DisabledButton(false);
  return false;
}

function GetConnectedDevice() {
  $("#cmbConnectedDvc").empty();
  DisabledButton(true);
  var res = GetConnectedDeviceList();
  if (res.httpStaus) {
    document.getElementById("txtStatus").value =
      "ErrorCode: " +
      res.data.ErrorCode +
      " ErrorDescription: " +
      res.data.ErrorDescription;
    if (res.data != null && res.data.ErrorCode == 0) {
      var connectedDevices = res.data.ErrorDescription;
      if (connectedDevices != null && connectedDevices != "") {
        connectedDevices = connectedDevices.split(":");
        if (connectedDevices != null && connectedDevices.length > 1) {
          connectedDevices = connectedDevices[1].split(",");
          if (connectedDevices != null && connectedDevices.length > 0) {
            for (var i = 0; i < connectedDevices.length; i++) {
              $("#cmbConnectedDvc").append(
                "<option value=" +
                  i +
                  ">" +
                  connectedDevices[i].trim() +
                  "</option>",
              );
            }
          }
        }
      } else {
        alert("Connected device not found");
        clearDeviceInfo();
      }
    }
  } else {
    alert(res.err);
  }
  DisabledButton(false);
  return false;
}

function Capture() {
  try {
    GetConnectedDevice();
    GetInfo();
    CheckDevice();
    GetImage("BMP");
    if (document.addEventListener) {
      document.addEventListener("DOMContentLoaded", function () {
        try {
          connectDevice("MFS500");
        } catch (ex) {}
      });
    }
    var fingerprint_message = document.getElementById("fingerprint_message");
    if (fingerprint_message) {
      fingerprint_message.innerText = "Place your finger on the scanner";
      fingerprint_message.style.color = "red";
    }
    document.getElementById("btnCapture").disabled = true;
    DisabledButton(true);
    document.getElementById("imgFinger").src = "";
    document.getElementById("txtImageInfo").value = "";
    document.getElementById("txtIsoTemplate").value = "";
    document.getElementById("txtIsoImage").value = "";
    if (!validate()) {
    } else {
      if (isInit == 1) {
        document.getElementById("txtStatus").value =
          "Capture is in progress......";
      }
      setTimeout(function () {
        var quality = $("#txtQuality").val();
        var timeout = $("#txtTimeout").val();
        if (timeout == "") {
          alert("Timeout must not be null");
          DisabledButton(false);
          return false;
        }
        if (timeout >= 0 && timeout % 1 == 0) {
        } else {
          alert("Invalid timeout or timeout should be greater or equal to 10");
          DisabledButton(false);
          return false;
        }
        var res = CaptureFinger(quality, timeout);
        if (res.httpStaus) {
          if (res.data.ErrorCode == "0") {
            document.getElementById("imgFinger").src =
              "data:image/bmp;base64," + res.data.BitmapData;
            var imageinfo =
              "Quality: " + res.data.Quality + " Nfiq: " + res.data.Nfiq;
            document.getElementById("txtImageInfo").value = imageinfo;
            document.getElementById("txtStatus").value =
              "ErrorCode: " +
              res.data.ErrorCode +
              " ErrorDescription: " +
              "Capture Success";
            GetImageByFormat();
            GetTemplateByFormat();
            if (document.getElementById("fingerprint_message")) {
              document.getElementById("fingerprint_message").innerText =
                "Fingerprint captured successfully.";
              document.getElementById("fingerprint_message").style.color =
                "green";
            }
            if (document.getElementById("thumbPanel")) {
              document.getElementById("thumbPanel").style.display = "block";
            }
            loadCompanies();
          } else {
            document.getElementById("txtStatus").value =
              "ErrorCode: " +
              res.data.ErrorCode +
              " ErrorDescription: " +
              res.data.ErrorDescription;
            alert(res.data.ErrorDescription);
          }
        } else {
          var txtStatus = document.getElementById("txtStatus");
          if (txtStatus && res && res.data) {
            txtStatus.value =
              "ErrorCode: " +
              res.data.ErrorCode +
              " ErrorDescription: " +
              res.data.ErrorDescription;
          }
          alert(res.err);
        }
      }, delayInMilliseconds);
    }
  } catch (e) {
    try {
      document.getElementById("txtStatus").value =
        "ErrorCode: " +
        (res && res.data ? res.data.ErrorCode : "") +
        " ErrorDescription: " +
        "";
    } catch (ex) {}
    alert(e);
  }
  DisabledButton(false);
  return false;
}

function Verify() {
  try {
    var isotemplate2 = document.getElementById("txtIsoTemplate").value;
    var tmpFormat = $("#ddlTemplateFormat").val();
    if (tmpFormat == "0") {
      alert("Please Select Template Type");
      return true;
    }
    var len = isotemplate2.trim().length;
    len = len + len;
    if (isotemplate1.trim() == "" || isotemplate2.trim() == "") {
      if (isotemplate1.trim() == "") {
        alert("Please Enter Template for matching");
        return true;
      }
      if (isotemplate2.trim() == "") {
        alert("Please Enter Gallery Template");
        return true;
      }
    } else if (isotemplate1.trim().length >= len) {
      alert("Please Enter Valid Template for matching");
      return false;
    } else {
      tmpFormat = tmpFormat - 1;
      var res = VerifyFinger(isotemplate1, isotemplate2, tmpFormat);
      if (res.httpStaus) {
        if (res.data.Status) {
          document.getElementById("txtStatus").value =
            "ErrorCode: " +
            res.data.ErrorCode +
            " ErrorDescription: " +
            res.data.ErrorDescription;
          alert("Finger matched");
        } else {
          if (res.data.ErrorCode != "0") {
            document.getElementById("txtStatus").value =
              "ErrorCode: " +
              res.data.ErrorCode +
              " ErrorDescription: " +
              res.data.ErrorDescription;
            alert(res.data.ErrorDescription);
          } else {
            document.getElementById("txtStatus").value =
              "ErrorCode: " +
              res.data.ErrorCode +
              " ErrorDescription: " +
              res.data.ErrorDescription;
            alert("Finger not matched");
          }
        }
      } else {
        alert(res.err);
      }
    }
  } catch (e) {
    alert(e);
  }
  return false;
}

function GetImageByFormat() {
  try {
    var imgFormat = $("#ddlImageFormat").val();
    if (imgFormat == "0") {
      alert("Please Select Image Type");
      return true;
    } else {
      imgFormat = imgFormat - 1;
      DisabledButton(true);
      var res = GetImage(imgFormat);
      if (res.httpStaus) {
        document.getElementById("txtStatus").value =
          "ErrorCode: " +
          res.data.ErrorCode +
          " ErrorDescription: " +
          res.data.ErrorDescription;
        if (res.data.ErrorCode == "0") {
          if (res.data != null) {
            document.getElementById("txtIsoImage").value = res.data.ImgData;
            console.log("the image data is " + res.data.ImgData);
          }
        }
      } else {
        alert(res.err);
      }
    }
  } catch (e) {
    alert(e);
  }
  DisabledButton(false);
  return false;
}

function GetTemplateByFormat() {
  try {
    var tmpFormat = $("#ddlTemplateFormat").val();
    if (tmpFormat == "0") {
      alert("Please Select Template Type");
      return true;
    } else {
      tmpFormat = tmpFormat - 1;
      DisabledButton(true);
      var res = GetTemplate(tmpFormat);
      if (res.httpStaus) {
        document.getElementById("txtStatus").value =
          "ErrorCode: " +
          res.data.ErrorCode +
          " ErrorDescription: " +
          res.data.ErrorDescription;
        if (res.data.ErrorCode == "0") {
          if (res.data != null) {
            document.getElementById("txtIsoTemplate").value = res.data.ImgData;
            console.log("the template data is " + res.data.ImgData);
          }
        }
      } else {
        alert(res.err);
      }
    }
  } catch (e) {
    alert(e);
  }
  DisabledButton(false);
  return false;
}

function validate() {
  var quality = document.getElementById("txtQuality").value.trim();
  var timeout = document.getElementById("txtTimeout").value.trim();
  if (quality == "") {
    alert("Quality must not be null");
    return false;
  }
  if (timeout == "") {
    alert("Timeout must not be null");
    return false;
  }
  if (quality > 0 && quality % 1 == 0) {
  } else {
    alert("Invalid quality");
    return false;
  }
  if (quality <= 100) {
  } else {
    alert("Quality should be between 1 to 100");
    return false;
  }
  if (timeout > 9 && timeout % 1 == 0) {
  } else {
    alert("Invalid timeout or timeout should be greater or equal to 10");
    return false;
  }
  return true;
}

function clearDeviceInfo() {
  document.getElementById("tdSerial").innerHTML = "";
  document.getElementById("tdMake").innerHTML = "";
  document.getElementById("tdModel").innerHTML = "";
  document.getElementById("tdWidth").innerHTML = "";
  document.getElementById("tdHeight").innerHTML = "";
}

function updateRegisterButton() {
  var btn = document.getElementById("btnRegister");
  if (isCompaniesLoaded && isUsersLoaded) {
    btn.disabled = false;
    $("#statusMessage")
      .removeClass("success error")
      .addClass("success")
      .text("All data loaded. Ready to register fingerprint.")
      .show();
    setTimeout(function () {
      $("#statusMessage").hide();
    }, 3000);
  } else {
    btn.disabled = true;
  }
}

function loadCompanies() {
  $.ajax({
    url: "http://localhost:3005/companies",
    method: "GET",
    dataType: "json",
    success: function (data) {
      if (data && data.success) {
        $("#ddlCompanies")
          .empty()
          .append('<option value="">Select company</option>');
        for (var i = 0; i < data.data.length; i++) {
          var comp = data.data[i];
          $("#ddlCompanies").append(
            '<option value="' +
              comp.VC_COMP_CODE +
              '">' +
              comp.COMPANY_NAME +
              "</option>",
          );
        }
        isCompaniesLoaded = true;
        updateRegisterButton();
      } else {
        $("#ddlCompanies")
          .empty()
          .append('<option value="">Failed to load companies</option>');
        alert("Failed to load companies");
      }
    },
    error: function (xhr, status, err) {
      $("#ddlCompanies")
        .empty()
        .append('<option value="">Error loading companies</option>');
      try {
        console.error("Error fetching companies:", err);
      } catch (e) {}
    },
  });
}

$(document).ready(function () {
  loadCompanies();
  $("#ddlCompanies").on("change", function () {
    var selectedCompany = $(this).val();
    $("#ddlUsers").empty().append('<option value="">Select user</option>');
    $("#txtCompcode").val(selectedCompany);
    isUsersLoaded = false;
    updateRegisterButton();
    if (!selectedCompany) return;
    $.ajax({
      url: "http://localhost:3005/company/" + selectedCompany + "/users",
      method: "GET",
      dataType: "json",
      success: function (data) {
        if (data && data.success) {
          for (var i = 0; i < data.data.length; i++) {
            var user = data.data[i];
            $("#ddlUsers").append(
              '<option value="' +
                user.CH_USER_CODE +
                '">' +
                user.VC_USER_NAME +
                "</option>",
            );
          }
          isUsersLoaded = true;
          updateRegisterButton();
        } else {
          alert("Failed to load users");
        }
      },
      error: function (xhr, status, err) {
        try {
          console.error("Error fetching users:", err);
        } catch (e) {}
      },
    });
  });

  $("#ddlUsers").on("change", function () {
    $("#txtUsercode").val($(this).val());
    checkRegisterButton();
  });

  $("#txtIsoTemplate").on("input", function () {
    checkRegisterButton();
  });
});

function DisabledButton(isDisabled) {
  if (isDisabled == false) {
    setTimeout(function () {
      $("#btnInfo").prop("disabled", isDisabled);
      $("#btnCapture").prop("disabled", isDisabled);
      $("#btnGetImage").prop("disabled", isDisabled);
      $("#btnCheckDevice").prop("disabled", isDisabled);
      $("#btnGetSupportedDevice").prop("disabled", isDisabled);
      $("#btnGetConnctedDevice").prop("disabled", isDisabled);
      $("#btnUnInit").prop("disabled", isDisabled);
    }, delayInMilliseconds);
  } else {
    $("#btnInfo").prop("disabled", isDisabled);
    $("#btnCapture").prop("disabled", isDisabled);
    $("#btnGetImage").prop("disabled", isDisabled);
    $("#btnCheckDevice").prop("disabled", isDisabled);
    $("#btnGetSupportedDevice").prop("disabled", isDisabled);
    $("#btnGetConnctedDevice").prop("disabled", isDisabled);
    $("#btnUnInit").prop("disabled", isDisabled);
  }
}

function checkRegisterButton() {
  var templateValue = $("#txtIsoTemplate").val().trim();
  var selectedUserValue = $("#ddlUsers").val();
  var selectedCompany = $("#ddlCompanies").val();
  if (templateValue === "" || !selectedUserValue || !selectedCompany) {
    $("#btnRegister").prop("disabled", true);
    $("#btnRegister").css("background-color", "red");
  } else {
    $("#btnRegister").prop("disabled", false);
    $("#btnRegister").css("background-color", "green");
  }
}

function registerUser(e) {
  if (e && e.preventDefault) {
    e.preventDefault();
  } else {
    try {
      window.event.returnValue = false;
    } catch (ex) {}
  }
  var VC_COMP_CODE = document.getElementById("txtCompcode").value;
  var CH_USER_CODE = document.getElementById("txtUsercode").value;
  var ddl = document.getElementById("ddlCompanies");
  var VC_COMPANY_NAME = "";
  if (ddl && ddl.options && ddl.selectedIndex >= 0) {
    VC_COMPANY_NAME = ddl.options[ddl.selectedIndex].text;
  }
  var fingerprint_template = document.getElementById("txtIsoTemplate").value;
  var fingerprint_image = document.getElementById("txtIsoImage").value;
  $.ajax({
    url: "http://localhost:3005/register/user",
    method: "POST",
    contentType: "application/json; charset=utf-8",
    data: JSON.stringify({
      VC_COMP_CODE: VC_COMP_CODE,
      CH_USER_CODE: CH_USER_CODE,
      VC_COMPANY_NAME: VC_COMPANY_NAME,
      fingerprint_template: fingerprint_template,
      fingerprint_image: fingerprint_image,
    }),
    dataType: "json",
    success: function (data) {
      if (data && data.success) {
        alert("User registered successfully!");
        try {
          location.reload();
        } catch (ex) {}
      } else {
        alert("Error registering user: " + (data.error || "Unknown error"));
      }
    },
    error: function (xhr, status, err) {
      alert("Error registering user: " + err);
    },
  });
}
