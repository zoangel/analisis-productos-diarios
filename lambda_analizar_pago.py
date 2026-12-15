import re
import unicodedata
import boto3
import json

textract  = boto3.client("textract", region_name="us-east-1")
s3        = boto3.client("s3", region_name="us-east-1")
dynamodb  = boto3.resource("dynamodb", region_name="us-east-1")

# ==============================================================================
# PROCESAMIENTO
# ==============================================================================
def normalizar_texto(texto):
    """Quita acentos y pasa a minúsculas."""
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("utf-8")
    return texto.lower().strip()

def limpiar_salida_textract(texto_crudo):
    """Extrae lista de ingredientes del texto de Textract."""
    # 1. Unir palabras cortadas por salto de línea con guion
    texto = re.sub(r"-\s*\n\s*", "", texto_crudo)
    # 2. Reemplazar saltos de línea por espacios
    texto = re.sub(r"\s+", " ", texto)
    # 3. Quitar prefijos como "Ingredientes:" o "Ingredients:"
    texto = re.sub(r"^.*?(ingredientes|ingredients)\s*:\s*", "", texto, flags=re.IGNORECASE)
    # 4. Quitar texto entre paréntesis (ej. "Aqua (Water)" -> "Aqua")
    texto = re.sub(r"\([^)]*\)", "", texto)
    # 5. Separar por comas, puntos y comas, o bullets
    lista_cruda = re.split(r"[,;•.]+", texto)
    
    ingredientes_limpios = []
    for item in lista_cruda:
        limpio = normalizar_texto(item).strip()
        if len(limpio) > 2:  # Solo ingredientes con más de 2 caracteres
            ingredientes_limpios.append(limpio)
    
    # Eliminar duplicados manteniendo orden
    return list(dict.fromkeys(ingredientes_limpios))

def buscar_advertencias(ingredientes):
    """Busca ingredientes en DynamoDB y obtiene advertencias_es con todos los campos."""
    if not ingredientes:
        return []
    
    # Crear llaves para batch_get_item
    llaves = [{"ingrediente_key": ing} for ing in ingredientes[:100]]
    
    # Usar cliente de DynamoDB
    client = dynamodb.meta.client
    respuesta = client.batch_get_item(
        RequestItems={
            "CatalogoIngredientes": {
                "Keys": llaves
            }
        }
    )
    
    items_encontrados = respuesta.get("Responses", {}).get("CatalogoIngredientes", [])
    
    # Extraer advertencias con toda la información
    advertencias = []
    for item in items_encontrados:
        advertencia = item.get("advertencia_es")
        if advertencia:
            advertencias.append({
                "ingrediente": item.get("ingrediente_key"),
                "nombre_comun_es": item.get("nombre_comun_es", ""),
                "nombre_quimico_es": item.get("nombre_quimico_es", ""),
                "advertencia": advertencia
            })
    
    return advertencias

# ==============================================================================
# HANDLER
# ==============================================================================
def lambda_handler(event, context):
    """
    Extrae ingredientes de etiqueta con Textract y busca advertencias en DynamoDB.
    """
    if "Records" in event:
        # Trigger desde S3
        record = event["Records"][0]["s3"]
        bucket = record["bucket"]["name"]
        key = record["object"]["key"]
    else:
        # Invocación directa (API web o CLI)
        body = event.get("body")
        if isinstance(body, str):
            try:
                body = json.loads(body)
            except json.JSONDecodeError:
                body = None
        source = body if body else event

        bucket = source.get("bucket", "almacen-img-cliente-productos-pago")
        key = source.get("key") or source.get("s3Key")

        if not key:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Falta 'key' o 's3Key'."})
            }

    print(f"[ANALIZAR] Procesando: s3://{bucket}/{key}")

    # Textract: extraer texto de la imagen
    try:
        response = textract.detect_document_text(
            Document={"S3Object": {"Bucket": bucket, "Name": key}}
        )
        texto_crudo = " ".join(
            block["Text"]
            for block in response["Blocks"]
            if block["BlockType"] == "LINE"
        )
        print(f"[ANALIZAR] Texto extraído: {len(texto_crudo)} caracteres")
    except Exception as e:
        print(f"[ERROR] Textract falló: {e}")
        return {
            "statusCode": 500,
            "body": json.dumps({"error": f"Textract falló: {str(e)}"})
        }

    # Limpiar y extraer lista de ingredientes
    ingredientes = limpiar_salida_textract(texto_crudo)
    print(f"[ANALIZAR] Ingredientes extraídos: {len(ingredientes)}")

    # Buscar advertencias en DynamoDB
    advertencias = buscar_advertencias(ingredientes)
    
    es_seguro = len(advertencias) == 0
    num_peligrosos = len(advertencias)

    # Generar URL pre-firmada de la imagen
    try:
        imagen_url = s3.generate_presigned_url(
            'get_object',
            Params={'Bucket': bucket, 'Key': key},
            ExpiresIn=3600
        )
    except Exception as e:
        print(f"[WARN] No se pudo generar URL de imagen: {e}")
        imagen_url = None

    # Construir respuesta formateada para el portal web
    respuesta = {
        "imagen_url": imagen_url,
        "estado": "✅ SEGURO" if es_seguro else "⚠️ ADVERTENCIA",
        "titulo": "Análisis de Ingredientes del Producto",
        "total_ingredientes": len(ingredientes),
        "total_ingredientes_peligrosos": num_peligrosos,
        "es_seguro": es_seguro,
        "mensaje_principal": (
            f"✅ Se revisaron {len(ingredientes)} ingredientes y no se encontraron alertas de salud."
            if es_seguro else
            f"⚠️ Se encontraron {num_peligrosos} ingrediente(s) con advertencia(s) entre los {len(ingredientes)} analizados."
        ),
        "recomendacion_llm": "",
        "ingredientes_peligrosos": advertencias,
        "explicacion_general": (
            "Los ingredientes marcados han sido identificados en la base de datos de ingredientes "
            "cosméticos de la OMS y la Unión Europea (CosIng) como potencialmente peligrosos para la salud. "
            "Pueden causar reacciones alérgicas, irritación cutánea u otros efectos según su composición."
        )
    }

    print(f"[ANALIZAR] ✓ {len(ingredientes)} ingredientes, {num_peligrosos} con advertencia")

    return {
        "statusCode": 200,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*"
        },
        "body": json.dumps(respuesta, ensure_ascii=False, indent=2)
    }
