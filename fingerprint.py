from flask import Flask, request, jsonify, send_from_directory
import cx_Oracle
import base64
from flask_cors import CORS
import webbrowser
import threading
import os
import sys
import requests
import urllib.parse
from typing import Dict, Optional

# -------------------------------
# Helpers: resource path + config loader
# -------------------------------
def resource_path(relative_path: str) -> str:
    """Return path relative to exe when frozen, otherwise relative to working dir."""
    if getattr(sys, "frozen", False):
        # running as exe created by PyInstaller
        base_path = os.path.dirname(sys.executable)
    else:
        # running from source
        base_path = os.path.abspath(".")

    return os.path.join(base_path, relative_path)


def load_configuration(file_name: str = "configuration.txt") -> Dict[str, str]:
    """
    Load a simple key:value configuration file.
    - Ignores blank lines and lines starting with '#'
    - Returns a dict of key -> value (stripped)
    """
    cfg: Dict[str, str] = {}
    path = resource_path(file_name)
    if not os.path.exists(path):
        print(f"⚠️ Configuration file not found at: {path}. Continuing with empty config.")
        return cfg

    with open(path, "r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if ":" not in line:
                continue
            key, val = line.split(":", 1)
            cfg[key.strip()] = val.strip()
    return cfg


# -------------------------------
# Load DB config from configuration.txt
# -------------------------------
_config = load_configuration("configuration.txt")
ORACLE_USER: Optional[str] = _config.get("db_username")
ORACLE_PASS: Optional[str] = _config.get("db_password")

# Construct ORACLE_DNS from separate components
dns_host = _config.get("DNS", "").split("/")[0] if _config.get("DNS") else None
dns_service = _config.get("DNS", "").split("/")[1] if _config.get("DNS") and "/" in _config.get("DNS", "") else None
dns_port = _config.get("dbPort", "1521")

if dns_host and dns_service:
    ORACLE_DNS = f"{dns_host}:{dns_port}/{dns_service}"
else:
    ORACLE_DNS = None

# Log config status (do not print secrets in production)
if ORACLE_USER and ORACLE_DNS:
    print(f"🔌 Loaded DB config")
else:
    print("ℹ️ ORACLE_USER and/or ORACLE_DNS not set in configuration.txt. App will still run but DB calls may fail.")


# -------------------------------
# Initialize Flask app
# -------------------------------
app = Flask(__name__, static_folder="Frontend")
CORS(app, origins=["http://127.0.0.1:3005", "http://localhost:3005"])


# -------------------------------
# Function to get a database connection
# -------------------------------
def get_connection():
    """
    Returns an open cx_Oracle connection using the module-level ORACLE_* values.
    Raises ValueError if required configuration is missing or malformed.
    """
    if not ORACLE_DNS:
        raise ValueError("ORACLE_DNS configuration is not set")
    if not ORACLE_USER:
        raise ValueError("ORACLE_USER configuration is not set")
    if ORACLE_PASS is None:
        # allow empty password string intentionally; treat None as missing
        raise ValueError("ORACLE_PASS configuration is not set")

    # Parse ORACLE_DNS expecting host:port/service
    try:
        host, port_service = ORACLE_DNS.split(":", 1)
        port, service_name = port_service.split("/", 1)
    except ValueError:
        raise ValueError("Invalid ORACLE_DNS format. Expected: host:port/service (e.g. localhost:1521/XEPDB1)")

    dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
    return cx_Oracle.connect(user=ORACLE_USER, password=ORACLE_PASS, dsn=dsn)


# -------------------------------
# Check DB connection at startup
# -------------------------------
def check_database_connection() -> bool:
    conn = None
    try:
        conn = get_connection()
        print("✅ Database connected successfully")
        return True
    except Exception as e:
        print("❌ Database connection failed:", str(e))
        return False
    finally:
        if conn:
            conn.close()


# -------------------------------
# Serve Frontend
# -------------------------------
@app.route("/")
def serve_index():
    return send_from_directory(app.static_folder, "index.html")


@app.route("/register.html")
def serve_register():
    return send_from_directory(app.static_folder, "register.html")


# -------------------------------
# Route: Get all fingerprints (already registered)
# -------------------------------
@app.route("/verify/users", methods=["GET"])
def verify_users():
    conn = None
    cursor = None
    try:
        comp_code = request.args.get('company')
        if not comp_code:
            return jsonify({"success": False, "message": "Company code is required"}), 400

        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute(
            """
            SELECT VC_COMP_CODE, CH_USER_CODE, FINGERPRINT_TEMPLATE, FINGERPRINT_IMAGE
            FROM MST_USERS_FINGERPRINT WHERE VC_COMP_CODE = :comp_code
            """,
            comp_code=comp_code
        )
        users = []
        for VC_COMP_CODE, CH_USER_CODE, FINGERPRINT_TEMPLATE, FINGERPRINT_IMAGE in cursor:
            # Robust reading for BLOB/LOB or bytes
            def _read_blob(blob):
                if blob is None:
                    return None
                try:
                    if hasattr(blob, "read"):
                        return blob.read()
                    return bytes(blob)
                except Exception:
                    try:
                        return bytes(blob)
                    except Exception:
                        return None

            tpl_bytes = _read_blob(FINGERPRINT_TEMPLATE)
            img_bytes = _read_blob(FINGERPRINT_IMAGE)

            tpl_b64 = base64.b64encode(tpl_bytes).decode("utf-8") if tpl_bytes else None
            img_b64 = base64.b64encode(img_bytes).decode("utf-8") if img_bytes else None

            user_data = {
                "VC_COMP_CODE": VC_COMP_CODE,
                "CH_USER_CODE": CH_USER_CODE,
                "fingerprint_template": tpl_b64,
                "fingerprint_image": img_b64,
            }
            users.append(user_data)

        return jsonify({"success": True, "data": users}), 200

    except Exception as e:
        print("Error fetching users:", str(e))
        return jsonify({"success": False, "message": "Failed to fetch users", "error": str(e)}), 500
    finally:
        if cursor:
            try:
                cursor.close()
            except Exception:
                pass
        if conn:
            conn.close()


# -------------------------------
# Route: Get all companies
# -------------------------------
@app.route("/companies", methods=["GET"])
def get_companies():
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        query = """
            SELECT  u.VC_COMP_CODE,
                   VC_COMPANY_NAME AS COMPANY_NAME
            FROM MST_COMPANY u where CH_ACTIVE='Y'
            ORDER BY VC_COMPANY_NAME
        """
        cursor.execute(query)

        columns = [col[0] for col in cursor.description]
        rows = [dict(zip(columns, row)) for row in cursor.fetchall()]

        return jsonify({"success": True, "data": rows}), 200

    except Exception as e:
        print("Error fetching companies:", str(e))
        return jsonify({"success": False, "message": "Failed to fetch companies", "error": str(e)}), 500
    finally:
        if cursor:
            try:
                cursor.close()
            except Exception:
                pass
        if conn:
            conn.close()


# -------------------------------
# Route: Get users under a company (not registered yet)
# -------------------------------
@app.route("/company/<comp_code>/users", methods=["GET"])
def get_users_by_company(comp_code):
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        query = """
            SELECT
                u.CH_USER_CODE,
                u.VC_USER_NAME,
                u.VC_COMP_CODE
            FROM MK_USERS u
            WHERE u.VC_COMP_CODE = :comp_code
              AND NOT EXISTS (
                SELECT 1
                FROM MST_USERS_FINGERPRINT f
                WHERE u.CH_USER_CODE = f.CH_USER_CODE
                  AND u.VC_COMP_CODE = f.VC_COMP_CODE
            )
            ORDER BY u.VC_USER_NAME
        """
        cursor.execute(query, {"comp_code": comp_code})

        columns = [col[0] for col in cursor.description]
        rows = [dict(zip(columns, row)) for row in cursor.fetchall()]

        return jsonify({"success": True, "data": rows}), 200

    except Exception as e:
        print("Error fetching users for company:", str(e))
        return jsonify({"success": False, "message": "Failed to fetch users for company", "error": str(e)}), 500
    finally:
        if cursor:
            try:
                cursor.close()
            except Exception:
                pass
        if conn:
            conn.close()


# -------------------------------
# Route: Get registered users under a company
# -------------------------------
@app.route("/company/<comp_code>/verify/users", methods=["GET"])
def get_registered_users_by_company(comp_code):
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        query = """
            SELECT
                f.VC_COMP_CODE,
                f.CH_USER_CODE,
                u.VC_USER_NAME,
                f.FINGERPRINT_TEMPLATE,
                f.FINGERPRINT_IMAGE
            FROM MST_USERS_FINGERPRINT f
            JOIN MK_USERS u ON f.CH_USER_CODE = u.CH_USER_CODE AND f.VC_COMP_CODE = u.VC_COMP_CODE
            WHERE f.VC_COMP_CODE = :comp_code
            ORDER BY u.VC_USER_NAME
        """
        cursor.execute(query, {"comp_code": comp_code})

        users = []
        for VC_COMP_CODE, CH_USER_CODE, VC_USER_NAME, FINGERPRINT_TEMPLATE, FINGERPRINT_IMAGE in cursor:
            # Robust reading for BLOB/LOB or bytes
            def _read_blob(blob):
                if blob is None:
                    return None
                try:
                    if hasattr(blob, "read"):
                        return blob.read()
                    return bytes(blob)
                except Exception:
                    try:
                        return bytes(blob)
                    except Exception:
                        return None

            tpl_bytes = _read_blob(FINGERPRINT_TEMPLATE)
            img_bytes = _read_blob(FINGERPRINT_IMAGE)

            tpl_b64 = base64.b64encode(tpl_bytes).decode("utf-8") if tpl_bytes else None
            img_b64 = base64.b64encode(img_bytes).decode("utf-8") if img_bytes else None

            user_data = {
                "VC_COMP_CODE": VC_COMP_CODE,
                "CH_USER_CODE": CH_USER_CODE,
                "VC_USER_NAME": VC_USER_NAME,
                "fingerprint_template": tpl_b64,
                "fingerprint_image": img_b64,
            }
            users.append(user_data)

        return jsonify({"success": True, "data": users}), 200

    except Exception as e:
        print("Error fetching registered users for company:", str(e))
        return jsonify({"success": False, "message": "Failed to fetch registered users for company", "error": str(e)}), 500
    finally:
        if cursor:
            try:
                cursor.close()
            except Exception:
                pass
        if conn:
            conn.close()


# -------------------------------
# Route: Get user template by company and user code
# -------------------------------
@app.route("/user/<comp_code>/<user_code>/template", methods=["GET"])
def get_user_template(comp_code, user_code):
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute(
            """
            SELECT FINGERPRINT_TEMPLATE
            FROM MST_USERS_FINGERPRINT
            WHERE VC_COMP_CODE = :comp_code AND CH_USER_CODE = :user_code
            """,
            comp_code=comp_code,
            user_code=user_code
        )

        row = cursor.fetchone()
        if row and row[0]:
            # Robust reading for BLOB/LOB or bytes
            def _read_blob(blob):
                if blob is None:
                    return None
                try:
                    if hasattr(blob, "read"):
                        return blob.read()
                    return bytes(blob)
                except Exception:
                    try:
                        return bytes(blob)
                    except Exception:
                        return None

            tpl_bytes = _read_blob(row[0])
            if tpl_bytes:
                template = base64.b64encode(tpl_bytes).decode("utf-8")
                return jsonify({"success": True, "template": template}), 200
        return jsonify({"success": False, "message": "Template not found"}), 404

    except Exception as e:
        print("Error fetching user template:", str(e))
        return jsonify({"success": False, "message": "Failed to fetch template", "error": str(e)}), 500
    finally:
        if cursor:
            try:
                cursor.close()
            except Exception:
                pass
        if conn:
            conn.close()


# -------------------------------
# Route: Get erp_url from config
# -------------------------------
@app.route("/config/erp_url", methods=["GET"])
def get_erp_url():
    erp_url = _config.get("erp_url")
    if erp_url:
        encoded_erp_url = urllib.parse.quote(erp_url)
        return jsonify({"success": True, "erp_url": encoded_erp_url}), 200
    else:
        return jsonify({"success": False, "message": "erp_url not found"}), 404


# -------------------------------
# Route: Proxy morfinauth requests to avoid CORS
# -------------------------------
@app.route("/morfinauth/<path:path>", methods=["GET", "POST", "PUT", "DELETE"])
def proxy_morfinauth(path):
    try:
        # Forward the request to the morfinauth server
        morfinauth_url = f"http://localhost:8030/morfinauth/{path}"

        # Get request data
        data = request.get_data()
        headers = {key: value for key, value in request.headers if key.lower() not in ['host', 'content-length']}

        # Make the request to morfinauth server
        response = requests.request(
            method=request.method,
            url=morfinauth_url,
            headers=headers,
            data=data,
            params=request.args
        )

        # Return the response
        return response.content, response.status_code, dict(response.headers)

    except Exception as e:
        print(f"Error proxying morfinauth request: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500


# -------------------------------
# Route: Register a user fingerprint
# -------------------------------
@app.route("/register/user", methods=["POST"])
def register_user():
    conn = None
    cursor = None
    try:
        data = request.json
        if not data:
            return jsonify({"success": False, "message": "No JSON payload received"}), 400

        VC_COMP_CODE = data.get("VC_COMP_CODE")
        CH_USER_CODE = data.get("CH_USER_CODE")
        fingerprint_template = data.get("fingerprint_template")
        fingerprint_image = data.get("fingerprint_image")

        if not VC_COMP_CODE or not CH_USER_CODE:
            return jsonify({"success": False, "message": "VC_COMP_CODE and CH_USER_CODE are required"}), 400

        # Convert Base64 strings to binary blobs (None if missing)
        template_blob = base64.b64decode(fingerprint_template) if fingerprint_template else None
        image_blob = base64.b64decode(fingerprint_image) if fingerprint_image else None

        conn = get_connection()
        cursor = conn.cursor()

        # If your Oracle driver needs explicit LOB binding you can add cursor.setinputsizes here.
        cursor.execute(
            """
            INSERT INTO MST_USERS_FINGERPRINT 
            (VC_COMP_CODE, CH_USER_CODE, FINGERPRINT_TEMPLATE, FINGERPRINT_IMAGE) 
            VALUES (:VC_COMP_CODE, :CH_USER_CODE, :template_blob, :image_blob)
            """,
            VC_COMP_CODE=VC_COMP_CODE,
            CH_USER_CODE=CH_USER_CODE,
            template_blob=template_blob,
            image_blob=image_blob,
        )

        conn.commit()
        return jsonify({"success": True, "message": "User registered successfully"}), 201

    except Exception as e:
        print("Error registering user:", str(e))
        return jsonify({"success": False, "message": "Failed to register user", "error": str(e)}), 500
    finally:
        if cursor:
            try:
                cursor.close()
            except Exception:
                pass
        if conn:
            conn.close()


# -------------------------------
# Optional: Test connection route (allows testing arbitrary DB creds at runtime)
# -------------------------------
@app.route("/test-connection", methods=["POST"])
def test_connection():
    try:
        data = request.json
        if not data:
            return jsonify({"success": False, "message": "No JSON payload received"}), 400

        ORACLE_USER_IN = data.get("db_username")
        ORACLE_PASS_IN = data.get("ORACLE_PASS")
        ORACLE_DNS_IN = data.get("ORACLE_DNS")

        if not ORACLE_USER_IN or not ORACLE_PASS_IN or not ORACLE_DNS_IN:
            return jsonify({"success": False, "message": "ORACLE_USER, ORACLE_PASS, and ORACLE_DNS are required"}), 400

        # Parse DNS: expect host:port/service
        try:
            host, port_service = ORACLE_DNS_IN.split(":", 1)
            port, service_name = port_service.split("/", 1)
            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
        except ValueError:
            return jsonify({"success": False, "message": "Invalid ORACLE_DNS format. Expected: host:port/service"}), 400

        # Attempt connection
        conn = cx_Oracle.connect(user=ORACLE_USER_IN, password=ORACLE_PASS_IN, dsn=dsn)
        conn.close()

        # Store credentials globally for runtime usage (does not modify configuration.txt)
        global db_credentials
        db_credentials = {"user": ORACLE_USER_IN, "pass": ORACLE_PASS_IN, "dns": ORACLE_DNS_IN}

        return jsonify({"success": True, "message": "Database connection successful"}), 200

    except cx_Oracle.DatabaseError as e:
        error_msg = str(e)
        return jsonify({"success": False, "message": f"Database connection failed: {error_msg}"}), 500
    except Exception as e:
        return jsonify({"success": False, "message": f"Unexpected error: {str(e)}"}), 500


# -------------------------------
# Auto-open browser (optional)
# -------------------------------
def open_browser():
    webbrowser.open_new("http://127.0.0.1:3005/Frontend/login.html")


# -------------------------------
# Main entry point
# -------------------------------
if __name__ == "__main__":
    check_database_connection()
    threading.Timer(1, open_browser).start()
    app.run(host="0.0.0.0", port=3005, debug=True, use_reloader=False)
