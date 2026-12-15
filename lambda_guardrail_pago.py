import boto3
import json
import re
import uuid

s3 = boto3.client("s3", region_name="us-east-1")

# ==============================================================================
# CONFIGURACIÓN
# ==============================================================================
BUCKET              = "almacen-img-cliente-productos-pago"
TAMANO_MAXIMO_BYTES = 5 * 1024 * 1024    # 5 MB
PRESIGNED_EXPIRY    = 300                # Presigned URL válida por 5 minutos
CONTENT_TYPES_VALIDOS = {
    ".jpg":  "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png":  "image/png",
    ".webp": "image/webp",
    ".bmp":  "image/bmp",
    ".tiff": "image/tiff",
}

# Patrones de inyección
PATRONES_INYECCION = re.compile(
    r"(select\s+|insert\s+|update\s+|delete\s+|drop\s+|union\s+|exec\s*\(|<script|"
    r"ignore\s+previous|ignore\s+all|you\s+are\s+now|act\s+as\s+|system\s*prompt|"
    r"jailbreak|dan\s+mode|prompt\s*injection)",
    re.IGNORECASE
)

# ==============================================================================
# VALIDACIONES PRE-SUBIDA
# ==============================================================================
def validar_nombre(nombre):
    """Verifica que el nombre no tenga patrones de inyección."""
    if PATRONES_INYECCION.search(nombre):
        return False, "Nombre de archivo contiene patrones sospechosos."
    if len(nombre) > 200:
        return False, "Nombre de archivo demasiado largo."
    return True, ""

def validar_extension(nombre):
    """Verifica que la extensión sea una imagen permitida."""
    ext = ("." + nombre.rsplit(".", 1)[-1].lower()) if "." in nombre else ""
    if ext not in CONTENT_TYPES_VALIDOS:
        return False, f"Extensión no permitida: {ext}"
    return True, ext

def validar_tamano(tamano_bytes):
    """Verifica que el tamaño declarado no supere el límite."""
    if tamano_bytes > TAMANO_MAXIMO_BYTES:
        mb = tamano_bytes / 1024 / 1024
        return False, f"Archivo demasiado grande: {mb:.2f} MB (máximo 5 MB)"
    if tamano_bytes <= 0:
        return False, "Tamaño de archivo inválido."
    return True, ""

# ==============================================================================
# HANDLER
# ==============================================================================
def lambda_handler(event, context):
    """
    Pre-subida: valida metadatos y genera presigned URL.
    """
    body = event.get("body")
    if isinstance(body, str):
        try:
            body = json.loads(body)
        except json.JSONDecodeError:
            return {"statusCode": 400, "body": json.dumps({"error": "Body JSON inválido."})}
    if not body:
        body = event

    # Aceptar ambos formatos de nombres de campo (snake_case y camelCase)
    nombre_archivo = str(body.get("nombre_archivo") or body.get("fileName") or "").strip()
    tamano_bytes   = int(body.get("tamano_bytes") or body.get("fileSize") or 0)

    if not nombre_archivo:
        return {"statusCode": 400, "body": json.dumps({"error": "Falta el campo 'nombre_archivo'."})}

    # 1. Validar nombre
    ok, msg = validar_nombre(nombre_archivo)
    if not ok:
        print(f"[GUARDRAIL-PAGO] Rechazado por nombre: {msg}")
        return {"statusCode": 400, "body": json.dumps({"error": msg})}

    # 2. Validar extensión
    ok, ext = validar_extension(nombre_archivo)
    if not ok:
        print(f"[GUARDRAIL-PAGO] Rechazado por extensión: {ext}")
        return {"statusCode": 400, "body": json.dumps({"error": ext})}

    # 3. Validar tamaño
    ok, msg = validar_tamano(tamano_bytes)
    if not ok:
        print(f"[GUARDRAIL-PAGO] Rechazado por tamaño: {msg}")
        return {"statusCode": 400, "body": json.dumps({"error": msg})}

    # Generar presigned URL
    key_s3       = f"uploads/{uuid.uuid4()}{ext}"
    content_type = CONTENT_TYPES_VALIDOS[ext]

    presigned_url = s3.generate_presigned_url(
        ClientMethod="put_object",
        Params={
            "Bucket":        BUCKET,
            "Key":           key_s3,
            "ContentType":   content_type,
            "ContentLength": tamano_bytes,
        },
        ExpiresIn=PRESIGNED_EXPIRY
    )

    print(f"[GUARDRAIL-PAGO] Presigned URL generada para {nombre_archivo} -> {key_s3}")

    return {
        "statusCode": 200,
        "body": json.dumps({
            "uploadUrl":     presigned_url,
            "upload_url":    presigned_url,
            "presignedUrl":  presigned_url,
            "s3Key":         key_s3,
            "key":           key_s3,
            "bucket":        BUCKET,
            "expira_en_seg": PRESIGNED_EXPIRY,
            "mensaje":       "URL válida por 5 minutos. Sube el archivo con PUT a uploadUrl."
        })
    }
