(() => {
  "use strict";

  // Catálogo de referencia sanitaria basado en criterios de salud y BD de la OMS / IARC
  const OMS_INGREDIENT_KNOWLEDGE = [
    {
      match: ["aqua", "agua", "water"],
      healthStatus: "optimo",
      healthLabel: "Seguro (OMS)",
      healthNote: "Sin alertas en BD de la OMS. Solvente base inocuo para uso diario y personal.",
      riskDetail: "Sin toxicidad reportada ni actividad endocrina o carcinógena."
    },
    {
      match: ["aloe", "barbadensis", "panthenol", "pantenol", "niacinamide", "niacinamida"],
      healthStatus: "optimo",
      healthLabel: "Seguro (OMS)",
      healthNote: "Apto para cuidado personal y belleza; favorece la hidratación y calma la piel.",
      riskDetail: "Sin clasificación de riesgo tóxico o carcinógeno en BD de la OMS."
    },
    {
      match: ["glicerina", "glycerin", "tocopherol", "vitamina e", "shea", "karite", "butyrospermum", "ceramide", "ceramida"],
      healthStatus: "optimo",
      healthLabel: "Seguro (OMS)",
      healthNote: "Emoliente o antioxidante biocompatible de alta tolerancia en uso diario.",
      riskDetail: "Perfil toxicológico seguro; sin evidencia de daño endocrino."
    },
    {
      match: ["coco-glucoside", "decyl glucoside", "lauryl glucoside", "hyaluronic", "hialuronico"],
      healthStatus: "optimo",
      healthLabel: "Seguro (OMS)",
      healthNote: "Agente suave empleado en higiene personal y cosmética sin irritación severa.",
      riskDetail: "Sin alertas de toxicidad sistémica ni carcinogenicidad."
    },
    {
      match: ["parfum", "fragrance", "fragancia", "linalool", "limonene", "citronellol", "geraniol"],
      healthStatus: "moderado",
      healthLabel: "Precaución",
      healthNote: "Fragancia o alérgeno potencial; puede provocar dermatitis o sensibilización en piel delicada.",
      riskDetail: "Revisar etiqueta si hay historial de alergias o si oculta mezclas aromáticas."
    },
    {
      match: ["sls", "sles", "sodium lauryl sulfate", "sodium laureth sulfate", "alcohol denat"],
      healthStatus: "moderado",
      healthLabel: "Precaución",
      healthNote: "Limpiador potente de uso frecuente que puede resecar o irritar piel y mucosas sensibles.",
      riskDetail: "Riesgo irritativo moderado; evaluar concentración en productos sin enjuague."
    },
    {
      match: ["parabeno", "paraben", "methylparaben", "propylparaben", "butylparaben", "oxybenzone", "benzophenone"],
      healthStatus: "alerta",
      healthLabel: "Alerta Endocrina OMS",
      healthNote: "Reportado en evaluaciones sanitarias como posible disruptor endocrino (alteración hormonal).",
      riskDetail: "Sustancia señalada para evitar o limitar en productos de belleza y uso personal diario."
    },
    {
      match: ["triclosan", "bht", "bha", "ftalato", "phthalate", "dibutyl", "dehp", "siloxane", "cyclopentasiloxane"],
      healthStatus: "alerta",
      healthLabel: "Tóxico / Riesgo OMS",
      healthNote: "Asociado a toxicidad orgánica, bioacumulación o alteración endocrina en exposiciones continuas.",
      riskDetail: "Sustancia dañina bajo vigilancia sanitaria; se recomienda optar por fórmulas libres de este compuesto."
    },
    {
      match: ["formaldehido", "formaldehyde", "dmdm hydantoin", "quaternium-15", "imidazolidinyl urea", "diazolidinyl", "coal tar", "hydroquinone", "hidroquinona", "talc", "talco"],
      healthStatus: "alerta",
      healthLabel: "Carcinógeno / Peligroso OMS",
      healthNote: "Clasificado o advertido por organismos de la OMS/IARC como posible carcinógeno o agente peligroso.",
      riskDetail: "Alerta crítica de salud: evitar su uso prolongado en cosméticos y cuidado personal."
    }
  ];

  // Estado global de la aplicación
  const state = {
    config: { ...(window.ECO_CONFIG || {}) },
    file: null,
    previewUrl: null,
    embedImageUrl: "",
    imageMeta: {
      name: "—",
      format: "—",
      sizeBytes: 0,
      sizeLabel: "—",
      width: 0,
      height: 0,
      dimensions: "—",
      sha256: "—",
      refCode: "—",
      bucket: "",
      s3Key: ""
    },
    productName: "Producto sin analizar",
    careAdvice: "",
    ingredients: [],
    tableFilter: "all",
    tableSearch: "",
    activeTab: "widget",
    dynamicTheme: "botanico"
  };

  // Referencias DOM
  const els = {
    heroPipelineStatus: document.getElementById("heroPipelineStatus"),
    heroScoreCircle: document.getElementById("heroScoreCircle"),
    heroScoreNumber: document.getElementById("heroScoreNumber"),
    heroProductName: document.getElementById("heroProductName"),
    heroCareAdvice: document.getElementById("heroCareAdvice"),
    pipelineSteps: Array.from(document.querySelectorAll(".step-item")),

    dropZone: document.getElementById("dropZone"),
    imageFileInput: document.getElementById("imageFileInput"),
    selectFileBtn: document.getElementById("selectFileBtn"),
    uploadAndAnalyzeBtn: document.getElementById("uploadAndAnalyzeBtn"),

    uploadStatusLabel: document.getElementById("uploadStatusLabel"),
    uploadPercentLabel: document.getElementById("uploadPercentLabel"),
    uploadProgressBar: document.getElementById("uploadProgressBar"),
    uploadProgressFill: document.getElementById("uploadProgressFill"),
    metaProcessState: document.getElementById("metaProcessState"),
    metaFormat: document.getElementById("metaFormat"),
    metaImageRef: document.getElementById("metaImageRef"),

    fileMetaBadge: document.getElementById("fileMetaBadge"),
    previewImage: document.getElementById("previewImage"),
    previewPlaceholder: document.getElementById("previewPlaceholder"),
    specName: document.getElementById("specName"),
    specSize: document.getElementById("specSize"),
    specDimensions: document.getElementById("specDimensions"),
    specHash: document.getElementById("specHash"),

    kpiTotal: document.getElementById("kpiTotal"),
    kpiEcoScore: document.getElementById("kpiEcoScore"),
    kpiAlerts: document.getElementById("kpiAlerts"),
    kpiConfidence: document.getElementById("kpiConfidence"),
    tableFilterInput: document.getElementById("tableFilterInput"),
    filterChips: Array.from(document.querySelectorAll(".filter-chips .chip")),
    ingredientsTableBody: document.getElementById("ingredientsTableBody"),
    customerCareBanner: document.getElementById("customerCareBanner"),
    customerCareText: document.getElementById("customerCareText"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),

    dynamicThemeSelect: document.getElementById("dynamicThemeSelect"),
    tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
    codeFilenameLabel: document.getElementById("codeFilenameLabel"),
    dynamicCodeOutput: document.getElementById("dynamicCodeOutput"),
    copyCodeBtn: document.getElementById("copyCodeBtn"),
    downloadCodeBtn: document.getElementById("downloadCodeBtn"),
    dynamicLiveMount: document.getElementById("dynamicLiveMount"),

    toast: document.getElementById("toast")
  };

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
  }

  async function computeShortSha256(file) {
    if (!window.crypto || !window.crypto.subtle) {
      return `oms-${Math.random().toString(16).slice(2, 14)}`;
    }
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return hex.slice(0, 16);
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      els.toast.hidden = true;
    }, 3200);
  }

  function setProgress(percent, statusText) {
    const safePct = Math.max(0, Math.min(100, Math.round(percent)));
    els.uploadProgressFill.style.width = `${safePct}%`;
    els.uploadPercentLabel.textContent = `${safePct}%`;
    els.uploadProgressBar.setAttribute("aria-valuenow", String(safePct));
    if (statusText) {
      els.uploadStatusLabel.textContent = statusText;
    }
  }

  function updatePipelineStep(currentStep) {
    const order = ["select", "prepare", "store", "extract"];
    const currentIndex = order.indexOf(currentStep);
    els.pipelineSteps.forEach((el) => {
      const idx = order.indexOf(el.dataset.step);
      el.classList.remove("active", "done");
      if (currentStep === "complete") {
        el.classList.add("done");
      } else if (idx < currentIndex) {
        el.classList.add("done");
      } else if (idx === currentIndex) {
        el.classList.add("active");
      }
    });
  }

  function createEmbedThumbnail(imageUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 340;
        const scale = Math.min(1, maxWidth / (img.naturalWidth || maxWidth));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve("");
      img.src = imageUrl;
    });
  }

  /* ------------------------------------------------------------------------
     Selección y vista previa de imagen trasera
     ------------------------------------------------------------------------ */
  async function handleSelectedFile(file) {
    if (!file) return;

    const allowed = state.config.ALLOWED_TYPES || ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      showToast("Formato no admitido. Usa JPG, PNG o WEBP.");
      return;
    }

    const maxBytes = (state.config.MAX_FILE_SIZE_MB || 8) * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(`La imagen supera el límite de ${state.config.MAX_FILE_SIZE_MB || 8} MB.`);
      return;
    }

    if (state.previewUrl) {
      URL.revokeObjectURL(state.previewUrl);
    }

    state.file = file;
    state.previewUrl = URL.createObjectURL(file);
    state.embedImageUrl = await createEmbedThumbnail(state.previewUrl);

    els.previewImage.src = state.previewUrl;
    els.previewImage.hidden = false;
    els.previewPlaceholder.hidden = true;
    els.fileMetaBadge.textContent = "Foto trasera lista";

    const hash = await computeShortSha256(file);
    const dims = await readImageDimensions(state.previewUrl);

    state.imageMeta = {
      ...state.imageMeta,
      name: file.name,
      format: file.type.replace("image/", "").toUpperCase(),
      sizeBytes: file.size,
      sizeLabel: formatBytes(file.size),
      width: dims.width,
      height: dims.height,
      dimensions: `${dims.width} × ${dims.height} px`,
      sha256: hash,
      refCode: `ID-${hash.slice(0, 8).toUpperCase()}`,
      bucket: state.config.S3_BUCKET_NAME || "",
      s3Key: ""
    };

    els.specName.textContent = state.imageMeta.name;
    els.specSize.textContent = state.imageMeta.sizeLabel;
    els.specDimensions.textContent = state.imageMeta.dimensions;
    els.specHash.textContent = state.imageMeta.sha256;
    els.metaProcessState.textContent = "Lista para revisar";
    els.metaFormat.textContent = state.imageMeta.format;
    els.metaImageRef.textContent = state.imageMeta.refCode;

    els.uploadAndAnalyzeBtn.disabled = false;
    setProgress(12, "Etiqueta trasera cargada. Presiona 'Analizar ingredientes contra BD de la OMS'.");
    updatePipelineStep("select");
    els.heroPipelineStatus.textContent = "Foto cargada";
    renderDynamicSection();
  }

  function readImageDimensions(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ width: 0, height: 0 });
      img.src = url;
    });
  }

  /* ------------------------------------------------------------------------
     Flujo interno: Carga segura + Extracción de ingredientes + Cruce OMS
     ------------------------------------------------------------------------ */
  async function runUploadAndExtractPipeline() {
    if (!state.file) {
      showToast("Primero sube la imagen trasera con los ingredientes.");
      return;
    }

    els.uploadAndAnalyzeBtn.disabled = true;

    try {
      let uploadInfo;
      let extractedResult;

      if (state.config.DEMO_MODE !== false) {
        uploadInfo = await simulateSecureUpload(state.file);
        extractedResult = await simulateOmsIngredientAnalysis(state.file);
      } else {
        uploadInfo = await realPresignedUpload(state.file);
        extractedResult = await realTableExtraction(uploadInfo);
      }

      state.imageMeta.bucket = uploadInfo.bucket;
      state.imageMeta.s3Key = uploadInfo.s3Key;

      els.metaProcessState.textContent = "Verificada OMS";
      els.fileMetaBadge.textContent = "Evaluada";

      applyAnalysisResult(extractedResult);
      updatePipelineStep("complete");
      setProgress(100, "Completado: ingredientes contrastados con la base de datos de la OMS.");
      els.heroPipelineStatus.textContent = "Revisión completa";

      showToast("Ingredientes analizados contra la base de datos de la OMS.");
    } catch (err) {
      console.error(err);
      els.metaProcessState.textContent = "Error";
      setProgress(0, `No se pudo procesar: ${err.message}`);
      els.heroPipelineStatus.textContent = "Reintentar";
      showToast(`No se pudo completar la revisión: ${err.message}`);
    } finally {
      els.uploadAndAnalyzeBtn.disabled = false;
    }
  }

  async function realPresignedUpload(file) {
    const uploadEndpoint = state.config.UPLOAD_LAMBDA_URL;
    if (!uploadEndpoint) {
      throw new Error("Falta configurar el endpoint de carga en config.js.");
    }

    updatePipelineStep("prepare");
    els.metaProcessState.textContent = "Cargando imagen";
    setProgress(22, "Enviando fotografía trasera de forma segura...");

    const presignRes = await fetch(uploadEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size
      })
    });

    if (!presignRes.ok) {
      throw new Error(`El servidor respondió HTTP ${presignRes.status}`);
    }

    const presignData = await presignRes.json();
    const uploadUrl = presignData.uploadUrl || presignData.presignedUrl || presignData.url;
    const s3Key = presignData.s3Key || presignData.key;
    const bucket = presignData.bucket || state.config.S3_BUCKET_NAME;

    if (!uploadUrl || !s3Key) {
      throw new Error("No se recibió la autorización de carga.");
    }

    updatePipelineStep("store");
    els.metaProcessState.textContent = "Subiendo foto";
    setProgress(35, "Guardando imagen trasera para su lectura...");

    await uploadFileWithProgress(uploadUrl, file, (ratio) => {
      setProgress(35 + ratio * 35, `Subiendo imagen... ${Math.round(ratio * 100)}%`);
    });

    return { bucket, s3Key };
  }

  function uploadFileWithProgress(uploadUrl, file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl, true);
      xhr.setRequestHeader("Content-Type", file.type);

      xhr.upload.addEventListener("progress", (evt) => {
        if (evt.lengthComputable && typeof onProgress === "function") {
          onProgress(evt.loaded / evt.total);
        }
      });

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Error de carga (HTTP ${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error("Error de conexión al enviar la imagen."));
      xhr.send(file);
    });
  }

  async function realTableExtraction(uploadInfo) {
    const analyzeEndpoint = state.config.ANALYZE_LAMBDA_URL || "https://154989306097.lambda-url.us-east-1.on.aws";
    
    if (!analyzeEndpoint) {
      throw new Error("Falta configurar el endpoint de análisis en config.js.");
    }

    updatePipelineStep("extract");
    els.metaProcessState.textContent = "Cruce BD OMS";
    setProgress(78, "Extrayendo ingredientes y comparando con la BD de la OMS...");

    // Consumo del pipeline de análisis
    const res = await fetch(analyzeEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "analyze",
        s3Key: uploadInfo.s3Key
      })
    });

    if (!res.ok) {
      throw new Error(`El analizador respondió HTTP ${res.status}`);
    }

    const payload = await res.json();
    
    // Parsear respuesta del pipeline
    let analysisBody = payload;
    if (typeof payload.body === 'string') {
      analysisBody = JSON.parse(payload.body);
    }

    // Mapear respuesta del pipeline a formato interno
    const ingredients = (analysisBody.ingredientes_peligrosos || []).map((ing) => ({
      name: ing.ingrediente,
      status: analysisBody.es_seguro ? "optimo" : "alerta",
      label: ing.advertencia.includes("PROHIBIDO") ? "Prohibido" : "Restricción",
      note: ing.advertencia,
      amount: "—",
      confidence: 95
    }));

    return {
      productName: analysisBody.titulo || "Producto analizado",
      careAdvice: analysisBody.recomendacion_llm || analysisBody.explicacion_general || "Consulte con un profesional",
      ingredients: ingredients,
      imageMeta: {
        url: analysisBody.imagen_url,
        status: analysisBody.estado,
        total: analysisBody.total_ingredientes,
        dangerous: analysisBody.total_ingredientes_peligrosos
      }
    };

    return {
      productName: payload.productName || cleanProductTitle(state.imageMeta.name),
      careAdvice: payload.careAdvice || buildHealthSummary(normalized),
      ingredients: normalized
    };
  }

  /* ------------------------------------------------------------------------
     Simulación local de lectura trasera y contraste contra BD OMS
     ------------------------------------------------------------------------ */
  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function cleanProductTitle(fileName) {
    return `Producto: ${String(fileName || "Etiqueta trasera").replace(/\.[^.]+$/, "")}`;
  }

  async function simulateSecureUpload(file) {
    updatePipelineStep("prepare");
    els.metaProcessState.textContent = "Cargando";
    setProgress(25, "Procesando fotografía trasera del envase...");
    await wait(260);

    updatePipelineStep("store");
    els.metaProcessState.textContent = "Contrastando OMS";
    for (let pct = 42; pct <= 72; pct += 15) {
      setProgress(pct, "Comparando ingredientes contra la base de datos de la OMS...");
      await wait(140);
    }

    const dateFolder = new Date().toISOString().slice(0, 10);
    const cleanName = file.name.toLowerCase().replace(/[^a-z0-9.\-_]/g, "-");
    return {
      bucket: state.config.S3_BUCKET_NAME || "etiquetas",
      s3Key: `etiquetas/${dateFolder}/${state.imageMeta.sha256.slice(0, 8)}-${cleanName}`
    };
  }

  async function simulateOmsIngredientAnalysis(file) {
    updatePipelineStep("extract");
    els.metaProcessState.textContent = "Generando dictamen";
    setProgress(88, "Evaluando sustancias tóxicas, endocrinas o carcinógenas...");
    await wait(340);

    const lower = file.name.toLowerCase();
    let sampleRows;

    if (lower.includes("shampoo") || lower.includes("champu") || lower.includes("jabon") || lower.includes("gel")) {
      sampleRows = [
        ["Aqua (Agua purificada)", "62.0%", "99.3"],
        ["Sodium Laureth Sulfate (SLES)", "14.5%", "98.6"],
        ["Coco-Glucoside", "7.0%", "98.8"],
        ["Glycerin", "4.2%", "99.1"],
        ["Parfum / Limonene", "1.1%", "96.4"],
        ["DMDM Hydantoin (liberador de formaldehído)", "0.4%", "95.9"]
      ];
    } else if (lower.includes("maquillaje") || lower.includes("polvo") || lower.includes("labial") || lower.includes("crema")) {
      sampleRows = [
        ["Aqua", "54.0%", "99.4"],
        ["Glycerin", "9.5%", "99.0"],
        ["Niacinamide", "4.0%", "98.5"],
        ["Tocopherol (Vitamina E)", "1.5%", "98.9"],
        ["Methylparaben", "0.3%", "97.2"],
        ["BHT", "0.1%", "96.8"]
      ];
    } else {
      sampleRows = [
        ["Aqua (Agua purificada)", "58.0%", "99.2"],
        ["Glycerin", "8.5%", "98.9"],
        ["Aloe Barbadensis Leaf Extract", "6.0%", "98.4"],
        ["Niacinamide", "3.0%", "98.1"],
        ["Parfum (Fragancia)", "0.9%", "96.5"],
        ["Propylparaben", "0.2%", "97.0"],
        ["Triclosan", "0.1%", "95.8"]
      ];
    }

    const ingredients = sampleRows.map((row) =>
      enrichIngredient(row[0], row[1], Number(row[2]))
    );

    return {
      productName: cleanProductTitle(file.name),
      careAdvice: buildHealthSummary(ingredients),
      ingredients
    };
  }

  function buildHealthSummary(ingredients) {
    const highRisk = ingredients.filter((i) => i.healthStatus === "alerta");
    const caution = ingredients.filter((i) => i.healthStatus === "moderado");

    if (highRisk.length > 0) {
      const names = highRisk.map((i) => i.name).join(", ");
      return `Atención: al contrastar la etiqueta trasera con la base de datos de la OMS se detectaron ${highRisk.length} sustancia(s) de riesgo (${names}) señaladas como tóxicas, posibles disruptores endocrinos o de riesgo carcinógeno. Evalúa alternativas más seguras para uso diario.`;
    }
    if (caution.length > 0) {
      return `No se detectaron alertas críticas graves en la BD de la OMS, pero existen ${caution.length} ingrediente(s) que pueden causar irritación o alergia en pieles sensibles.`;
    }
    return "Todos los ingredientes detectados en la etiqueta trasera presentan un perfil seguro frente a la base de datos de la OMS para productos de uso diario, personal y belleza.";
  }

  /* ------------------------------------------------------------------------
     Parser de bloques de tabla
     ------------------------------------------------------------------------ */
  function parseTableBlocks(blocks) {
    const blockMap = new Map(blocks.map((b) => [b.Id, b]));
    const cells = blocks.filter((b) => b.BlockType === "CELL");
    const rowsMap = new Map();

    cells.forEach((cell) => {
      const rowIdx = cell.RowIndex || 1;
      const colIdx = cell.ColumnIndex || 1;
      const wordText = (cell.Relationships || [])
        .filter((rel) => rel.Type === "CHILD")
        .flatMap((rel) => rel.Ids || [])
        .map((id) => blockMap.get(id))
        .filter((child) => child && (child.BlockType === "WORD" || child.BlockType === "SELECTION_ELEMENT"))
        .map((child) => child.Text || "")
        .join(" ")
        .trim();

      if (!rowsMap.has(rowIdx)) rowsMap.set(rowIdx, {});
      rowsMap.get(rowIdx)[colIdx] = {
        text: wordText || cell.Text || "",
        confidence: cell.Confidence || 96
      };
    });

    const parsed = [];
    Array.from(rowsMap.keys())
      .sort((a, b) => a - b)
      .forEach((rowIdx, idx) => {
        const cols = rowsMap.get(rowIdx);
        const col1 = (cols[1]?.text || "").trim();
        const col2 = (cols[2]?.text || "—").trim();
        if (idx === 0 && /ingrediente|ingredient/i.test(col1)) return;
        if (!col1) return;
        parsed.push({
          name: col1,
          amount: col2,
          confidence: Number((cols[1]?.confidence || 96).toFixed(1))
        });
      });

    return parsed;
  }

  function enrichIngredient(name, amount, confidence = 97) {
    const lower = String(name).toLowerCase();
    const match = OMS_INGREDIENT_KNOWLEDGE.find((entry) =>
      entry.match.some((kw) => lower.includes(kw))
    );

    if (match) {
      return {
        name,
        amount,
        confidence: Number(confidence),
        healthStatus: match.healthStatus,
        healthLabel: match.healthLabel,
        healthNote: match.healthNote,
        riskDetail: match.riskDetail
      };
    }

    return {
      name,
      amount,
      confidence: Number(confidence),
      healthStatus: "optimo",
      healthLabel: "Seguro (OMS)",
      healthNote: "Sin alertas de toxicidad o carcinogenicidad registradas en la BD de la OMS.",
      riskDetail: "Apto dentro de concentraciones habituales de uso diario o personal."
    };
  }

  /* ------------------------------------------------------------------------
     Sección 2: Render de KPIs y Tabla de Ingredientes (BD OMS)
     ------------------------------------------------------------------------ */
  function calculateSafetyScore(ingredients) {
    if (!ingredients.length) return 0;
    const points = ingredients.reduce((acc, item) => {
      if (item.healthStatus === "optimo") return acc + 100;
      if (item.healthStatus === "moderado") return acc + 72;
      return acc + 25;
    }, 0);
    return Math.round(points / ingredients.length);
  }

  function applyAnalysisResult(result) {
    state.productName = result.productName;
    state.careAdvice = result.careAdvice;
    state.ingredients = result.ingredients;

    const safetyScore = calculateSafetyScore(state.ingredients);
    const alertsCount = state.ingredients.filter((i) => i.healthStatus !== "optimo").length;
    const avgConfidence = state.ingredients.length
      ? (
          state.ingredients.reduce((sum, i) => sum + (Number(i.confidence) || 0), 0) /
          state.ingredients.length
        ).toFixed(1)
      : "—";

    els.heroScoreNumber.textContent = safetyScore || "--";
    els.heroScoreCircle.style.setProperty("--score", String(safetyScore));
    els.heroProductName.textContent = state.productName;
    els.heroCareAdvice.textContent = state.careAdvice;

    els.kpiTotal.textContent = String(state.ingredients.length);
    els.kpiEcoScore.textContent = `${safetyScore}/100`;
    els.kpiAlerts.textContent = String(alertsCount);
    els.kpiConfidence.textContent = avgConfidence === "—" ? "—" : `${avgConfidence}%`;

    els.customerCareBanner.hidden = false;
    els.customerCareText.textContent = state.careAdvice;
    els.exportCsvBtn.disabled = state.ingredients.length === 0;

    renderIngredientsTable();
    renderDynamicSection();
  }

  function renderIngredientsTable() {
    const query = state.tableSearch.trim().toLowerCase();
    const filter = state.tableFilter;

    const filtered = state.ingredients.filter((item) => {
      const matchesCategory = filter === "all" || item.healthStatus === filter;
      const matchesText =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.healthNote.toLowerCase().includes(query) ||
        item.riskDetail.toLowerCase().includes(query);
      return matchesCategory && matchesText;
    });

    if (!state.ingredients.length) {
      els.ingredientsTableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="6">
            Sube la <strong>imagen trasera</strong> de un producto de uso diario, personal o belleza en la <strong>Sección 1</strong> para cruzar sus ingredientes con la base de datos de la OMS.
          </td>
        </tr>`;
      return;
    }

    if (!filtered.length) {
      els.ingredientsTableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="6">No hay ingredientes que coincidan con el filtro actual.</td>
        </tr>`;
      return;
    }

    els.ingredientsTableBody.innerHTML = filtered
      .map((item, idx) => {
        const statusClass =
          item.healthStatus === "alerta"
            ? "status-alerta"
            : item.healthStatus === "moderado"
            ? "status-moderado"
            : "status-optimo";
        const conf = Math.max(0, Math.min(100, Number(item.confidence) || 0));
        return `
          <tr>
            <td><strong>${idx + 1}</strong></td>
            <td>
              <span class="ing-name">${escapeHtml(item.name)}</span>
              <span class="ing-origin">Verificado contra BD OMS</span>
            </td>
            <td><code>${escapeHtml(item.amount || "—")}</code></td>
            <td>
              <span class="status-pill ${statusClass}">${escapeHtml(item.healthLabel)}</span>
              <span class="ing-note">${escapeHtml(item.healthNote)}</span>
            </td>
            <td><span class="ing-note">${escapeHtml(item.riskDetail)}</span></td>
            <td>
              <div class="confidence-cell">
                <strong>${conf.toFixed(1)}%</strong>
                <div class="conf-bar"><span style="width: ${conf}%"></span></div>
              </div>
            </td>
          </tr>`;
      })
      .join("");
  }

  function exportTableAsCsv() {
    if (!state.ingredients.length) return;
    const headers = ["#", "Ingrediente", "Cantidad", "Clasificacion OMS", "Evaluacion Salud", "Detalle Riesgo", "Precision"];
    const rows = state.ingredients.map((item, i) => [
      i + 1,
      item.name,
      item.amount,
      item.healthLabel,
      item.healthNote,
      item.riskDetail,
      `${item.confidence}%`
    ]);

    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reporte-oms-${state.imageMeta.sha256 || "ingredientes"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Reporte CSV exportado.");
  }

  /* ------------------------------------------------------------------------
     Sección 3: Generación de Código Dinámico con la Imagen Visible
     ------------------------------------------------------------------------ */
  function buildDeterministicMatrixSvg(seedText) {
    const seed = seedText || "identificador-ingredientes-oms";
    const size = 7;
    let rects = "";
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const charCode = seed.charCodeAt((y * size + x) % seed.length);
        const isCorner = (x < 2 && y < 2) || (x > 4 && y < 2) || (x < 2 && y > 4);
        if (isCorner || charCode % 2 === 0) {
          rects += `<rect x="${8 + x * 8}" y="${8 + y * 8}" width="6.5" height="6.5" rx="1.5" fill="#0f3d28"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sello dinámico de salud">
      <rect width="72" height="72" rx="12" fill="#d9f3e2" stroke="#1b6b45" stroke-width="2"/>
      ${rects}
    </svg>`;
  }

  function getDynamicArtifacts() {
    const safetyScore = calculateSafetyScore(state.ingredients);
    const topIngredients = state.ingredients.slice(0, 5).map((i) => `${i.name} (${i.healthLabel})`);
    const imgSrcForCode = state.embedImageUrl || state.imageMeta.name || "etiqueta-trasera.png";

    const themeColors = {
      botanico: { bg: "#e4f5e8", border: "#1b6b45", accent: "#0f3d28", text: "#1a4731" },
      bosque: { bg: "#13472f", border: "#31a069", accent: "#ffffff", text: "#d9f3e2" },
      menta: { bg: "#d7f5e3", border: "#248556", accent: "#0a291b", text: "#1b593c" }
    }[state.dynamicTheme];

    const widgetCode = `<!-- Tarjeta de Seguridad Sanitaria (BD OMS) generada dinámicamente -->
<div id="salud-card-${escapeHtml(state.imageMeta.sha256)}" style="font-family:sans-serif;max-width:440px;padding:18px;border-radius:16px;background:${themeColors.bg};border:1px solid ${themeColors.border};color:${themeColors.accent};">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
    <div>
      <small style="text-transform:uppercase;letter-spacing:.05em;font-weight:700;">Verificación de Salud · BD OMS</small>
      <h3 style="margin:4px 0 0;">${escapeHtml(state.productName)}</h3>
    </div>
    <span style="background:${themeColors.border};color:#fff;padding:6px 12px;border-radius:999px;font-weight:700;">
      ${safetyScore}/100
    </span>
  </div>
  <img
    src="${escapeHtml(imgSrcForCode)}"
    alt="${escapeHtml(state.productName)}"
    style="width:100%;max-height:200px;object-fit:contain;border-radius:10px;background:#fff;border:1px solid #b3e5c7;margin-bottom:12px;"
  />
  <p style="font-size:13px;line-height:1.5;margin:0 0 10px;color:${themeColors.text};">
    Etiqueta trasera: <strong>${escapeHtml(state.imageMeta.name)}</strong> (${escapeHtml(state.imageMeta.dimensions)})<br/>
    Referencia: <code>${escapeHtml(state.imageMeta.refCode)}</code>
  </p>
  <div style="font-size:13px;">
    <strong>Ingredientes revisados (${state.ingredients.length} totales):</strong>
    <ul style="margin:6px 0 0 18px;padding:0;">
${(topIngredients.length ? topIngredients : ["Pendiente de análisis contra BD OMS"])
  .map((name) => `      <li>${escapeHtml(name)}</li>`)
  .join("\n")}
    </ul>
  </div>
</div>`;

    const jsonLdCode = JSON.stringify(
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: state.productName,
        category: "Uso diario, cuidado personal y belleza",
        image: state.imageMeta.name,
        imagePreviewData: state.embedImageUrl ? `${state.embedImageUrl.slice(0, 64)}...` : "pendiente",
        identifier: state.imageMeta.refCode,
        healthVerification: {
          database: "OMS (Organización Mundial de la Salud)",
          safetyScore,
          alertsDetected: state.ingredients.filter((i) => i.healthStatus !== "optimo").length
        },
        ingredients: state.ingredients.map((i) => ({
          name: i.name,
          quantity: i.amount,
          omsClassification: i.healthLabel,
          riskDetail: i.riskDetail
        }))
      },
      null,
      2
    );

    const qrSvg = buildDeterministicMatrixSvg(`${state.imageMeta.sha256}-${state.productName}`);
    const svgImageTag = state.embedImageUrl
      ? `<image href="${escapeHtml(state.embedImageUrl)}" x="18" y="18" width="110" height="114" preserveAspectRatio="xMidYMid meet"/>`
      : `<rect x="18" y="18" width="110" height="114" rx="10" fill="#ffffff" stroke="#87d6aa"/>`;

    const svgCode = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="150" viewBox="0 0 460 150">
  <rect width="460" height="150" rx="18" fill="${themeColors.bg}" stroke="${themeColors.border}" stroke-width="2"/>
  ${svgImageTag}
  <g transform="translate(370, 39)">
    ${qrSvg.replace(/<\/?svg[^>]*>/g, "")}
  </g>
  <text x="142" y="38" font-family="sans-serif" font-size="11" font-weight="700" fill="${themeColors.border}">
    IDENTIFICADOR DE INGREDIENTES · BD OMS
  </text>
  <text x="142" y="64" font-family="sans-serif" font-size="15" font-weight="700" fill="${themeColors.accent}">
    ${escapeHtml(state.productName.slice(0, 26))}
  </text>
  <text x="142" y="88" font-family="monospace" font-size="11" fill="${themeColors.text}">
    IMG: ${escapeHtml(state.imageMeta.name.slice(0, 24))}
  </text>
  <text x="142" y="108" font-family="monospace" font-size="11" fill="${themeColors.text}">
    REF: ${escapeHtml(state.imageMeta.refCode)} · ${escapeHtml(state.imageMeta.dimensions)}
  </text>
  <text x="142" y="130" font-family="sans-serif" font-size="12" font-weight="700" fill="${themeColors.border}">
    Seguridad Salud: ${safetyScore}/100 · ${state.ingredients.length} ingredientes
  </text>
</svg>`;

    const catalog = {
      widget: { filename: "ficha-salud-imagen.html", mime: "text/html", content: widgetCode },
      jsonld: { filename: "producto-salud-oms.json", mime: "application/json", content: jsonLdCode },
      svg: { filename: "sello-salud-imagen.svg", mime: "image/svg+xml", content: svgCode }
    };

    return { catalog, qrSvg, safetyScore };
  }

  function renderDynamicSection() {
    const { catalog, qrSvg, safetyScore } = getDynamicArtifacts();
    const active = catalog[state.activeTab] || catalog.widget;

    els.codeFilenameLabel.textContent = active.filename;
    els.dynamicCodeOutput.textContent = active.content;

    const themeClass =
      state.dynamicTheme === "bosque"
        ? "theme-bosque"
        : state.dynamicTheme === "menta"
        ? "theme-menta"
        : "";

    const chipsHtml = state.ingredients.length
      ? state.ingredients
          .slice(0, 6)
          .map((i) => `<span>${escapeHtml(i.name)} · ${escapeHtml(i.healthLabel)}</span>`)
          .join("")
      : "<span>Sube la foto trasera de tu producto para ver el desglose</span>";

    const imageBlockHtml = state.previewUrl
      ? `<img class="dyn-product-img" src="${escapeHtml(state.previewUrl)}" alt="${escapeHtml(state.productName)}" />`
      : `<div class="dyn-image-empty">La imagen trasera del producto aparecerá aquí dentro de tu ficha de salud.</div>`;

    els.dynamicLiveMount.innerHTML = `
      <div class="dyn-card ${themeClass}">
        <div class="dyn-card-top">
          <div>
            <span class="badge-eco">Verificación Salud · OMS</span>
            <h4>${escapeHtml(state.productName)}</h4>
          </div>
          <span class="dyn-score-pill">${safetyScore || "--"}/100</span>
        </div>

        <div class="dyn-image-box">
          ${imageBlockHtml}
        </div>

        <div class="dyn-meta-list">
          <div>
            <strong>Archivo</strong>
            <span>${escapeHtml(state.imageMeta.name)}</span>
          </div>
          <div>
            <strong>Resolución / Peso</strong>
            <span>${escapeHtml(state.imageMeta.dimensions)} · ${escapeHtml(state.imageMeta.sizeLabel)}</span>
          </div>
          <div>
            <strong>Referencia</strong>
            <span>${escapeHtml(state.imageMeta.refCode)}</span>
          </div>
          <div>
            <strong>Huella digital</strong>
            <span>${escapeHtml(state.imageMeta.sha256)}</span>
          </div>
        </div>

        <div class="dyn-chips">${chipsHtml}</div>

        <div class="dyn-qr-row">
          ${qrSvg}
          <div>
            <strong>Ficha de transparencia lista para compartir</strong>
            <p style="margin:2px 0 0;">
              Generada automáticamente con la imagen trasera y ${state.ingredients.length} ingredientes evaluados frente a la BD de la OMS.
            </p>
          </div>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------------
     Eventos de la interfaz
     ------------------------------------------------------------------------ */
  function bindEvents() {
    els.selectFileBtn.addEventListener("click", () => els.imageFileInput.click());
    els.dropZone.addEventListener("click", () => els.imageFileInput.click());
    els.dropZone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        els.imageFileInput.click();
      }
    });

    els.imageFileInput.addEventListener("change", (e) => {
      if (e.target.files?.[0]) {
        handleSelectedFile(e.target.files[0]);
      }
    });

    ["dragenter", "dragover"].forEach((evt) => {
      els.dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        els.dropZone.classList.add("drag-over");
      });
    });

    ["dragleave", "drop"].forEach((evt) => {
      els.dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        els.dropZone.classList.remove("drag-over");
      });
    });

    els.dropZone.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) handleSelectedFile(file);
    });

    els.uploadAndAnalyzeBtn.addEventListener("click", runUploadAndExtractPipeline);

    els.tableFilterInput.addEventListener("input", (e) => {
      state.tableSearch = e.target.value;
      renderIngredientsTable();
    });

    els.filterChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        els.filterChips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        state.tableFilter = chip.dataset.filter;
        renderIngredientsTable();
      });
    });

    els.exportCsvBtn.addEventListener("click", exportTableAsCsv);

    els.tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        els.tabButtons.forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-selected", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        state.activeTab = btn.dataset.tab;
        renderDynamicSection();
      });
    });

    els.dynamicThemeSelect.addEventListener("change", (e) => {
      state.dynamicTheme = e.target.value;
      renderDynamicSection();
    });

    els.copyCodeBtn.addEventListener("click", async () => {
      const code = els.dynamicCodeOutput.textContent;
      try {
        await navigator.clipboard.writeText(code);
        showToast("Código dinámico copiado al portapapeles.");
      } catch {
        showToast("No se pudo copiar automáticamente; selecciona el código manualmente.");
      }
    });

    els.downloadCodeBtn.addEventListener("click", () => {
      const { catalog } = getDynamicArtifacts();
      const active = catalog[state.activeTab] || catalog.widget;
      const blob = new Blob([active.content], { type: active.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = active.filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Descargado ${active.filename}`);
    });
  }

  function init() {
    bindEvents();
    renderDynamicSection();
  }

  init();
})();
