import json
import boto3

s3_client = boto3.client("s3", region_name="us-east-1")
bedrock_client = boto3.client("bedrock-runtime", region_name="us-east-1")
ssm_client = boto3.client("ssm", region_name="us-east-1")

def obtener_system_prompt():
    """Lee el system prompt desde Parameter Store."""
    try:
        response = ssm_client.get_parameter(
            Name="/cosmetics/bedrock/system-prompt",
            WithDecryption=False
        )
        return response['Parameter']['Value']
    except Exception as e:
        print(f"Error obteniendo prompt: {e}")
        return "Eres un asesor de salud de productos cosméticos breve y empático."

def obtener_url_imagen(bucket, key):
    """Genera URL pre-firmada para acceder a la imagen en S3."""
    try:
        url = s3_client.generate_presigned_url(
            'get_object',
            Params={'Bucket': bucket, 'Key': key},
            ExpiresIn=3600
        )
        return url
    except Exception as e:
        print(f"Error generando URL de imagen: {e}")
        return None

def generar_recomendacion(datos_ingredientes, num_peligrosos, system_prompt):
    """Usa Claude 3 Haiku para generar recomendación (max 300 palabras)."""
    
    # Construir mensaje basado SOLO en datos de la BD
    niveles_riesgo = {}
    for adv in datos_ingredientes:
        ingrediente = adv.get('ingrediente', 'desconocido')
        advertencia = adv.get('advertencia', '')
        # Extraer nivel de riesgo de la advertencia
        if 'PROHIBIDO' in advertencia:
            niveles_riesgo[ingrediente] = 'prohibido'
        elif 'RESTRINGIDO' in advertencia:
            niveles_riesgo[ingrediente] = 'restringido'
        else:
            niveles_riesgo[ingrediente] = 'advertencia'
    
    # Contar por nivel
    prohibidos = sum(1 for v in niveles_riesgo.values() if v == 'prohibido')
    restringidos = sum(1 for v in niveles_riesgo.values() if v == 'restringido')
    
    detalles = f"Hallazgos: {prohibidos} prohibido(s), {restringidos} restringido(s)."
    
    mensaje_usuario = f"""
Producto analizado: se encontraron {num_peligrosos} ingrediente(s) con advertencias.
{detalles}

Genera una recomendación (máximo 300 palabras) basada SOLO en estos datos:
- Si hay prohibidos: NO usar el producto.
- Si hay restringidos: usar con precaución o consultar dermatólogo.
- Sé informativo pero empático. No repitas nombres de ingredientes.
- Explica brevemente el riesgo y la acción recomendada.
"""
    
    try:
        response = bedrock_client.invoke_model(
            modelId="anthropic.claude-3-haiku-20240307-v1:0",
            contentType="application/json",
            accept="application/json",
            body=json.dumps({
                "anthropic_version": "bedrock-2023-06-01",
                "max_tokens": 500,
                "system": system_prompt,
                "messages": [
                    {
                        "role": "user",
                        "content": mensaje_usuario
                    }
                ]
            })
        )
        
        resultado = json.loads(response['body'].read())
        recomendacion = resultado['content'][0]['text']
        
        # Contar palabras y limitar a ~300
        palabras = recomendacion.split()
        if len(palabras) > 300:
            recomendacion = ' '.join(palabras[:300]) + "..."
        
        return recomendacion
    except Exception as e:
        import traceback
        print(f"Error llamando a Bedrock: {e}")
        print(f"Traceback: {traceback.format_exc()}")
        return "Por favor, consulte con un profesional de salud."

def lambda_handler(event, context):
    """Recibe datos de lambda_analizar_pago y formatea respuesta."""
    
    # Parsear input
    if isinstance(event.get("body"), str):
        datos = json.loads(event["body"])
    else:
        datos = event
    
    # Obtener datos
    total_ingredientes = datos.get("total_ingredientes_extraidos", 0)
    es_seguro = datos.get("es_seguro", True)
    advertencias = datos.get("advertencias", [])
    num_peligrosos = len(advertencias)
    
    # URL de imagen
    s3_bucket = datos.get("s3_bucket", "almacen-img-cliente-productos-pago")
    s3_key = datos.get("s3_key", "")
    url_imagen = obtener_url_imagen(s3_bucket, s3_key) if s3_key else None
    
    # Mensaje principal (datos de la BD, no del modelo)
    if es_seguro:
        mensaje_principal = f"✅ Análisis completado: Se revisaron {total_ingredientes} ingredientes y NO se encontraron ingredientes con advertencias de salud según la base de datos de la OMS."
    else:
        mensaje_principal = f"⚠️ ALERTA: Se encontraron {num_peligrosos} ingrediente(s) con advertencia(s) de salud entre los {total_ingredientes} analizados."
    
    # Recomendación generada por LLM (solo si hay peligrosos)
    recomendacion_llm = ""
    if not es_seguro:
        system_prompt = obtener_system_prompt()
        recomendacion_llm = generar_recomendacion(advertencias, num_peligrosos, system_prompt)
    
    # Explicación general (datos de la BD)
    explicacion_general = (
        "Los ingredientes marcados han sido identificados en la base de datos de ingredientes "
        "cosméticos de la OMS y la Unión Europea (CosIng) como potencialmente peligrosos para la salud. "
        "Estos pueden causar reacciones alérgicas, irritación cutánea, o efectos más graves según su composición química."
    )
    
    # Construir respuesta
    respuesta = {
        "imagen_url": url_imagen,
        "estado": "✅ SEGURO" if es_seguro else "⚠️ ADVERTENCIA",
        "titulo": "Análisis de Ingredientes del Producto",
        "total_ingredientes": total_ingredientes,
        "total_ingredientes_peligrosos": num_peligrosos,
        "es_seguro": es_seguro,
        "mensaje_principal": mensaje_principal,
        "recomendacion_llm": recomendacion_llm,  # Hasta 300 palabras
        "ingredientes_peligrosos": advertencias,  # Tabla completa de la BD
        "explicacion_general": explicacion_general  # De la BD, no del modelo
    }
    
    return {
        "statusCode": 200,
        "body": json.dumps(respuesta, ensure_ascii=False, indent=2)
    }
