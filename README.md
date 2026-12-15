\# 🧪 Sistema de Análisis y Validación de Ingredientes Cosméticos (AWS)



Arquitectura \*serverless\* desplegada en \*\*AWS (`us-east-1`)\*\* diseñada para extraer, validar y analizar los ingredientes de productos cosméticos a partir de imágenes cargadas por los usuarios, generando recomendaciones automatizadas mediante Inteligencia Artificial Generativa.



\---



\## 🏗️ Arquitectura del Sistema



\*(Aquí puedes insertar la imagen de tu diagrama: `!\[Arquitectura AWS](./diagrama.png)`)\*



\### 🧩 Componentes Desplegados



\* \*\*Portal Web (Frontend):\*\* Interfaz de usuario para la carga de imágenes y visualización de resultados.

\* \*\*AWS Lambda (3 funciones en producción):\*\*

&#x20; \* `lambda\_guardrail`: Ejecutada en la fase de pre-subida para validar los metadatos del archivo antes de permitir su almacenamiento.

&#x20; \* `lambda\_upload` (o `lambda\_analizar\_pago`): Disparada automáticamente tras la carga en S3; orquesta la extracción de texto, la consulta de advertencias y la invocación al modelo de IA.

&#x20; \* `lambda\_modelo\_respuesta`: Encargada de estructurar el \*prompt\* y formatear la respuesta generada por el LLM.

\* \*\*Amazon S3:\*\*

&#x20; \* Bucket `almacen-img-cliente-productos-pago`: Almacena las imágenes subidas desde el portal y cuenta con un \*trigger\* automático hacia `lambda\_upload`.

\* \*\*Amazon Textract:\*\* Servicio de OCR utilizado para leer y extraer el listado de ingredientes desde la imagen del producto.

\* \*\*Amazon DynamoDB:\*\*

&#x20; \* Tabla `CatalogoIngredientes`: Base de datos NoSQL con \*\*4,882 ingredientes\*\* catalogados bajo las normativas de la \*\*OMS\*\* y \*\*EU CosIng\*\* para identificar alertas o restricciones.

\* \*\*AWS Systems Manager (Parameter Store):\*\*

&#x20; \* Parámetro `/cosmetics/bedrock/system-prompt`: Almacena de forma centralizada y segura las instrucciones base (\*system prompt\*) para el modelo generativo.

\* \*\*Amazon Bedrock:\*\*

&#x20; \* Modelo \*\*Claude 3 Haiku\*\*: Procesa los ingredientes detectados junto con sus advertencias para redactar una recomendación breve y una explicación clara para el usuario.



\---



\## 🔄 Flujo de Ejecución



1\. \*\*Pre-subida y Validación:\*\* El usuario selecciona una imagen en el \*\*Portal Web\*\*. Antes de subirla, se invoca `lambda\_guardrail` para verificar que los metadatos cumplan con los criterios establecidos.

2\. \*\*Almacenamiento:\*\* Una vez validada, el portal sube la imagen al bucket `almacen-img-cliente-productos-pago` en \*\*Amazon S3\*\*.

3\. \*\*Disparo Automático:\*\* El evento de creación de objeto en S3 (\*S3 Event\*) activa automáticamente a `lambda\_upload`.

4\. \*\*Extracción y Consulta:\*\*

&#x20;  \* `lambda\_upload` envía la imagen a \*\*Amazon Textract\*\* para extraer el texto de los ingredientes.

&#x20;  \* Con los ingredientes identificados, consulta la tabla `CatalogoIngredientes` en \*\*DynamoDB\*\* para obtener las advertencias regulatorias correspondientes.

5\. \*\*Generación de Recomendación (IA):\*\*

&#x20;  \* `lambda\_upload` invoca a `lambda\_modelo\_respuesta`.

&#x20;  \* Esta función recupera el \*system prompt\* desde \*\*Parameter Store\*\* (`/cosmetics/bedrock/system-prompt`) y envía el contexto a \*\*Claude 3 Haiku (Amazon Bedrock)\*\*.

6\. \*\*Entrega de Resultados:\*\* El sistema retorna un objeto \*\*JSON\*\* al \*\*Portal Web\*\* que contiene:

&#x20;  \* Imagen procesada

&#x20;  \* Tabla detallada de ingredientes y advertencias

&#x20;  \* Recomendación breve

&#x20;  \* Explicación del análisis



\---



\## 📦 Estructura de la Respuesta (JSON)



```json

{

&#x20; "imagen\_url": "s3://almacen-img-cliente-productos-pago/...",

&#x20; "ingredientes": \[

&#x20;   {

&#x20;     "nombre": "Ejemplo Ingredient",

&#x20;     "estado": "Permitido / Advertencia",

&#x20;     "fuente": "OMS / EU CosIng"

&#x20;   }

&#x20; ],

&#x20; "recomendacion": "Resumen breve generado por Claude 3 Haiku.",

&#x20; "explicacion": "Detalle comprensible sobre los hallazgos en el producto."

}

```



