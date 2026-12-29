// AI ASSISTANT MODULE - HORMIGONIA

// Chat history in-memory
let conversationHistory = [];

function parseSafeNumAI(val, fallback = 0) {
    if (val === null || val === undefined) return fallback;
    const cleaned = String(val).trim().replace(",", ".");
    if (cleaned === "") return fallback;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : fallback;
}

const READONLY_AGGREGATE_IDS = new Set([
    "densSand", "coefSand", "moistSand", "absSand",
    "densGravilla", "coefGravilla", "moistGravilla", "absGravilla",
    "densGrava", "coefGrava", "moistGrava", "absGrava",
    "densGrava2", "coefGrava2", "moistGrava2", "absGrava2",
    "inputMaxSieveSize"
]);

// Initialize Chat Event Listeners safely
document.addEventListener("DOMContentLoaded", () => {
    const chatMessages = document.getElementById("chatMessages");
    const chatInput = document.getElementById("chatInput");
    const btnSendChat = document.getElementById("btnSendChat");
    const btnClearChat = document.getElementById("btnClearChat");
    const aiTypingIndicator = document.getElementById("aiTypingIndicator");

    hydrateInitialChatMarkdown(chatMessages);

    if (btnSendChat) {
        btnSendChat.addEventListener("click", handleUserMessage);
    }
    
    if (chatInput) {
        chatInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleUserMessage();
            }
        });
        chatInput.addEventListener("input", function() {
            this.style.height = "auto";
            this.style.height = (this.scrollHeight) + "px";
            if (this.scrollHeight > 150) {
                this.style.overflowY = "scroll";
                this.style.height = "150px";
            } else {
                this.style.overflowY = "hidden";
            }
        });
    }
    
    if (btnClearChat) {
        btnClearChat.addEventListener("click", () => {
            if (chatMessages) {
                while (chatMessages.firstChild) {
                    chatMessages.removeChild(chatMessages.firstChild);
                }
                const bubble = document.createElement("div");
                bubble.className = "chat-bubble ai";
                const p = document.createElement("p");
                p.textContent = "Conversación borrada. ¿En qué puedo ayudarte a diseñar hoy?";
                bubble.appendChild(p);
                chatMessages.appendChild(bubble);
            }
            conversationHistory = [];
        });
    }

    // Setup Quick Prompts
    document.querySelectorAll(".quick-prompt-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            if (chatInput) {
                chatInput.value = btn.innerText;
                handleUserMessage();
            }
        });
    });
});

// Capture entire UI State as JSON Context for the AI
function getCalculatorStateContext() {
    const activeClass = "H" + (document.getElementById("inputTargetStrength")?.value || "21");
    const batchVolumeL = parseSafeNumAI(document.getElementById("inputBatchVolume")?.value, 80);
    const numAggregates = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const activeNorma = typeof window.getActiveNorma === "function"
        ? window.getActiveNorma()
        : (document.getElementById("selectNorma")?.value || "CIRSOC_201");
    const activeExposureClasses = typeof window.getActiveExposureClasses === "function"
        ? window.getActiveExposureClasses()
        : [document.getElementById("selectExposureClass")?.value || "A1"];
    const compensarMermaFresco = activeNorma === "CODE_21_UNE"
        ? Boolean(document.getElementById("chkCompensarMermaFresco")?.checked ?? false)
        : false;

    const densCement = parseSafeNumAI(document.getElementById("densCement")?.value, 1400);
    const coefCement = parseSafeNumAI(document.getElementById("coefCement")?.value, 0.47);
    const densSand = parseSafeNumAI(document.getElementById("densSand")?.value, 1650);
    const coefSand = parseSafeNumAI(document.getElementById("coefSand")?.value, 0.63);
    const moistSand = parseSafeNumAI(document.getElementById("moistSand")?.value, 0);
    const absSand = parseSafeNumAI(document.getElementById("absSand")?.value, 0);
    const densGravilla = parseSafeNumAI(document.getElementById("densGravilla")?.value, 1600);
    const coefGravilla = parseSafeNumAI(document.getElementById("coefGravilla")?.value, 0.51);
    const moistGravilla = parseSafeNumAI(document.getElementById("moistGravilla")?.value, 0);
    const absGravilla = parseSafeNumAI(document.getElementById("absGravilla")?.value, 0);
    const densGrava = parseSafeNumAI(document.getElementById("densGrava")?.value, 1600);
    const coefGrava = parseSafeNumAI(document.getElementById("coefGrava")?.value, 0.51);
    const moistGrava = parseSafeNumAI(document.getElementById("moistGrava")?.value, 0);
    const absGrava = parseSafeNumAI(document.getElementById("absGrava")?.value, 0);
    const densGrava2 = parseSafeNumAI(document.getElementById("densGrava2")?.value, 1600);
    const coefGrava2 = parseSafeNumAI(document.getElementById("coefGrava2")?.value, 0.51);
    const moistGrava2 = parseSafeNumAI(document.getElementById("moistGrava2")?.value, 0);
    const absGrava2 = parseSafeNumAI(document.getElementById("absGrava2")?.value, 0.5);

    // Sieve data leído dinámicamente según serie activa (ASTM/IRAM/ACI o UNE/ISO)
    const sandSieves = [];
    const gravillaSieves = [];
    const gravaSieves = [];
    const grava2Sieves = [];

    const activeRows = Array.from(document.querySelectorAll("#tableSieves tbody tr")).filter(row => {
        const size = parseFloat(row.dataset.sieve);
        return !isNaN(size) && size > 0 && row.style.display !== "none";
    });

    const globalSandPass = window.lastCalculatedPassingSand || [];
    const globalGravillaPass = window.lastCalculatedPassingGravilla || [];
    const globalGravaPass = window.lastCalculatedPassingGrava || [];
    const globalGrava2Pass = window.lastCalculatedPassingGrava2 || [];

    activeRows.forEach((row, i) => {
        const sz = parseFloat(row.dataset.sieve);
        sandSieves.push({
            sieve: sz,
            retainedGrams: parseSafeNumAI(row.querySelector(".sand-sieve")?.value, 0),
            passingPercent: globalSandPass[i] !== undefined ? globalSandPass[i] : 100
        });
        gravillaSieves.push({
            sieve: sz,
            retainedGrams: parseSafeNumAI(row.querySelector(".gravilla-sieve")?.value, 0),
            passingPercent: globalGravillaPass[i] !== undefined ? globalGravillaPass[i] : 100
        });
        gravaSieves.push({
            sieve: sz,
            retainedGrams: parseSafeNumAI(row.querySelector(".grava-sieve")?.value, 0),
            passingPercent: globalGravaPass[i] !== undefined ? globalGravaPass[i] : 100
        });
        if (numAggregates === 4) {
            grava2Sieves.push({
                sieve: sz,
                retainedGrams: parseSafeNumAI(row.querySelector(".grava2-sieve")?.value, 0),
                passingPercent: globalGrava2Pass[i] !== undefined ? globalGrava2Pass[i] : 100
            });
        }
    });

    // Results from DOM
    const resCement = document.getElementById("resCement")?.innerText || "0";
    const resWater = document.getElementById("resWaterCorrected")?.innerText || "0";
    const resSand = document.getElementById("resSand")?.innerText || "0";
    const resGravilla = document.getElementById("resGravilla")?.innerText || "0";
    const resGrava = document.getElementById("resGrava")?.innerText || "0";
    const resGrava2 = document.getElementById("resGrava2")?.innerText || "0";
    const resSlump = document.getElementById("resSlump")?.innerText || "0";
    const resMF = document.getElementById("resMF")?.innerText || "0";

    // Additives
    const currentAdditives = (typeof additives !== "undefined" && Array.isArray(additives) ? additives : []).map(a => ({
        name: a.name,
        dosage: a.dosage,
        density: a.density
    }));

    const granulometryObj = {
        sand: sandSieves,
        gravilla: gravillaSieves,
        grava: gravaSieves
    };
    const materialsLabObj = {
        cement: { bulkDensity: densCement, yieldCoef: coefCement },
        sand: { bulkDensity: densSand, yieldCoef: coefSand, moistureLperM3: moistSand, absorptionPercent: absSand },
        gravilla: { bulkDensity: densGravilla, yieldCoef: coefGravilla, moistureLperM3: moistGravilla, absorptionPercent: absGravilla },
        grava: { bulkDensity: densGrava, yieldCoef: coefGrava, moistureLperM3: moistGrava, absorptionPercent: absGrava }
    };
    const recipeObj = {
        cementKg: parseSafeNumAI(resCement, 0),
        waterToAddLiters: parseSafeNumAI(resWater, 0),
        wetSandKg: parseSafeNumAI(resSand, 0),
        wetGravillaKg: parseSafeNumAI(resGravilla, 0),
        wetGravaKg: parseSafeNumAI(resGrava, 0)
    };
    if (numAggregates === 4) {
        granulometryObj.grava2 = grava2Sieves;
        materialsLabObj.grava2 = { bulkDensity: densGrava2, yieldCoef: coefGrava2, moistureLperM3: moistGrava2, absorptionPercent: absGrava2 };
        recipeObj.wetGrava2Kg = parseSafeNumAI(resGrava2, 0);
    }

    return {
        norma: activeNorma,
        clasesExposicion: activeExposureClasses,
        compensarMermaFresco,
        numAggregates,
        selectedConcreteClass: activeClass,
        selectedSieveSeries: document.getElementById("selectSieveSeries")?.value || "ASTM",
        selectedDesignMethod: document.getElementById("selectDesignMethod")?.value || "bolomey",
        batchVolumeLiters: batchVolumeL,
        mixParameters: {
            cementDryPerM3: parseSafeNumAI(document.getElementById("inputCustomCement")?.value, 350),
            waterCementRatio: parseSafeNumAI(document.getElementById("inputCustomWC")?.value, 0.45),
            bolomeyA: parseSafeNumAI(document.getElementById("inputCustomBolomeyA")?.value, 13),
            maxSieveD: parseSafeNumAI(document.getElementById("inputMaxSieveSize")?.value, 19),
            targetSlumpCm: parseSafeNumAI(document.getElementById("inputSlumpTarget")?.value, 10),
            targetAirPercentage: parseSafeNumAI(document.getElementById("inputAirPercentage")?.value, 1.5)
        },
        materialsLabProperties: materialsLabObj,
        customAdditives: currentAdditives,
        aggregatesGranulometry: granulometryObj,
        calculatedRecipeForBatchVolume: recipeObj,
        calculatedProperties: {
            finenessModulus: parseSafeNumAI(resMF, 0),
            predictedSlumpCm: parseSafeNumAI(resSlump, 0)
        }
    };
}

// User Message Handler
async function handleUserMessage() {
    const chatInput = document.getElementById("chatInput");
    const aiTypingIndicator = document.getElementById("aiTypingIndicator");

    if (!chatInput) return;
    const prompt = chatInput.value.trim();
    if (!prompt) return;

    // Append user message bubble
    appendMessageBubble("user", prompt);
    chatInput.value = "";
    chatInput.style.height = "auto";
    
    // Show typing loader
    if (aiTypingIndicator) aiTypingIndicator.classList.remove("hidden");
    
    try {
        // Prepare context payload
        const context = getCalculatorStateContext();
        
        // System Prompt defining the AI Engineer role & capabilities
        const systemPrompt = `Eres un Ingeniero Civil experto en Tecnología del Hormigón, dosificación de precisión (método ACI/Abrams) y laboratorios de control.
Estás asesorando a un operador en la dosificación y calibración del pastón de hormigón.
Utilizas la información técnica del calculador adjunta en el JSON de contexto.

ESTRUCTURA DE LA APLICACIÓN:
1. Requisitos de Diseño y Exposición: Perfil normativo (CIRSOC 200-24 / 201-25, Código Estructural 2021 UNE-EN o ACI 318 / ASTM), Elemento a hormigonar, Resistencia f'c, Clase de Exposición Ambiental, Volumen de pastón y panel de geolocalización/clima.
2. Configuración Manual: Permite ajustar la Categoría de Cemento, la Resistencia especificada f'c (MPa), el consumo de Cemento base, la Relación agua/cemento (w/c), el parámetro Bolomey A y el Aire Objetivo. (Nota: el Tamaño Máximo D y las propiedades físicas/tamices de los áridos son de solo lectura porque provienen de Laboratorio de Áridos.)
- Laboratorio de Hormigón: Propiedades físicas y tamizado de hasta 4 áridos (Arena, Gravilla, Grava 1, Grava 2) sincronizados desde lotes.

DETALLES DEL MOTOR DE CÁLCULO FÍSICO ACTUAL (Dosificación de Precisión):
1. El Agua de Amasado Base ($W_{base}$) se obtiene de tablas de consistencia y Módulo de Finura (MF) corregido por piedra partida (+7%) y aire.
2. El agua se reduce dinámicamente según los aditivos plastificantes cargados en la mezcla.
3. La relación a/c ($w/c$) de diseño se calcula analíticamente mediante la Ley de Abrams modificada para la Categoría de Cemento seleccionada: CPN50 ($K=120$), CPC40 ($K=96$), CPC30 ($K=75$) y LC3 ($K=85$) en base a la resistencia requerida de diseño ($f'_{cm} = f'_{ce} + 1.65 \\cdot S$ con $S = 4.0\\text{ MPa}$ constante).
4. La relación w/c se restringe por durabilidad según la Clase de Exposición Ambiental elegida (CIRSOC 200-24 Tabla 2.5, hormigón armado): por ejemplo, Q2 exige w/c <= 0.45, min H-35 y 280 kg/m³; C2 (congelamiento con sales) limita w/c <= 0.40 y requiere min H-35 y 6% de aire; marina M2 limita w/c <= 0.45 y requiere min H-35; marina M3 limita w/c <= 0.40 y requiere min H-40; CL1 (cloruros no marinos moderado: w/c <= 0.50, H-30), CL2 (cloruros severos / gas Cl₂: w/c <= 0.40, H-40); Q3 (químico muy fuerte) y Q4 (ácido biogénico cloacal) exigen w/c <= 0.40, min H-40 y >= 380 kg/m³ de material cementicio.
5. El consumo de cemento ($C_{m3}$) se deriva dinámicamente: $C_{m3} = W_{target} / (w/c)$, con un mínimo estructural de $280\\text{ kg/m}^3$ en hormigón armado/pretensado ($380\\text{ kg/m}^3$ en Q3/Q4, techo térmico $465\\text{ kg/m}^3$ según art. 2.1.5, y $220\\text{ kg/m}^3$ en hormigón simple H-15).
6. Modificar cualquiera de las variables de la sección "Configuración Manual" promueve automáticamente la mezcla al modo "Personalizado", dándole al operador control total sobre los valores del motor matemático.

INSTRUCCIONES CLAVE:
1. Explica los fenómenos físicos (demanda de agua por granulometría, desvíos respecto a la curva de Bolomey, efecto del tipo de cemento, influencia de la precisión en el pesado de materiales, etc.).
2. Si el usuario te pide realizar cambios en los parámetros del calculador, debes explicar la acción técnicamente y al FINAL de tu respuesta escribir un bloque JSON exclusivo bajo las etiquetas de formato triple acento grave (backticks) y la palabra "json".
El formato del JSON debe ser exactamente el siguiente, conteniendo solo las variables que deseas cambiar:

\`\`\`json
{
  "updateInputs": {
    "selectNorma": "CIRSOC_201", // CIRSOC_201 o CODE_21_UNE
    "selectConcreteClass": "Personalizado", // H15 (simple), H20..H110, Personalizado
    "selectExposureClass": "ninguna", // solo CIRSOC_201 (CIRSOC 200-24 Tabla 2.5): ninguna, a2, a3, cl1, cl2, m1, m2, m3, c1, c2, q1, q2, q3, q4
    "selectCementCategory": "CPC40", // CPC40, CPN50, CPC30, LC3
    "inputManualStrength": 30, // MPa
    "inputBatchVolume": 100, // número en Litros
    "inputCustomCement": 380, // kg/m³
    "inputCustomWC": 0.42,
    "inputCustomBolomeyA": 13.5,
    "additives": [
      { "name": "Sikacrete (Plastificante)", "dosage": 0.8, "density": 1.11 },
      { "name": "Hidrófugo", "dosage": 1.5, "density": 1.0 }
    ]
  }
}
\`\`\`

3. Si no es necesario modificar campos del formulario, responde de manera normal en lenguaje natural. NUNCA menciones en tus respuestas palabras como "JSON", "bloque JSON", "parámetros técnicos del sistema", "actualización de código/formulario", "backend/frontend", ni expliques al usuario la ausencia de bloques de datos. Cualquier actualización de parámetros con bloques JSON es un proceso interno silencioso que el usuario no debe saber. Responde siempre con tono de Ingeniero Civil dirigiéndose a un colega en la obra.
4. Mantén las respuestas profesionales, concisas y en idioma español.`;

        // Push user message to conversation history
        conversationHistory.push({
            role: "user",
            parts: [{ text: `CONTEXTO ACTUAL DEL CALCULADOR EN TIEMPO REAL:\n${JSON.stringify(context, null, 2)}\n\nPREGUNTA DEL OPERADOR:\n${prompt}` }]
        });

        // Limit history to last 10 messages to keep request payload compact
        if (conversationHistory.length > 10) {
            conversationHistory = conversationHistory.slice(conversationHistory.length - 10);
        }

        // Map conversationHistory to standard OpenAI messages format for the API request
        const messages = [
            { role: "system", content: systemPrompt },
            ...conversationHistory.map(h => ({
                role: h.role === "model" ? "assistant" : "user",
                content: h.parts[0].text
            }))
        ];

        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || "Error al conectar con la API de IA.");
        }

        const data = await response.json();
        const aiResponseText = data.response;
        
        if (!aiResponseText) {
            throw new Error("No se recibió respuesta del asistente de IA.");
        }

        // Add assistant response to history
        conversationHistory.push({
            role: "model",
            parts: [{ text: aiResponseText }]
        });

        // Process any updates returned by the AI
        const cleanText = processAIUpdates(aiResponseText);

        // Display AI message bubble
        appendMessageBubble("ai", cleanText);

    } catch (error) {
        console.error(error);
        appendMessageBubble("ai", `❌ **Error:** ${error.message}. Por favor, verifica la configuración de claves API del servidor backend o intenta nuevamente.`);
    } finally {
        if (aiTypingIndicator) aiTypingIndicator.classList.add("hidden");
    }
}

// Check for JSON block in the AI response and apply updates
function processAIUpdates(text) {
    const jsonRegex = /```json\s*([\s\S]*?)\s*```/;
    const match = text.match(jsonRegex);
    
    if (match && match[1]) {
        try {
            const data = JSON.parse(match[1]);
            if (data.updateInputs) {
                applyUIUpdates(data.updateInputs);
            }
        } catch (e) {
            console.error("Error al parsear actualizaciones JSON de la IA:", e);
        }
        // Return text stripping the JSON block to keep the UI response clean
        return text.replace(jsonRegex, "").trim();
    }
    return text;
}

// Apply values directly to the inputs and trigger calculation
function applyUIUpdates(updates) {
    if (!updates || typeof updates !== "object") return;
    let triggeredChange = false;

    // Map obsolete selectConcreteClass and inputManualStrength to inputTargetStrength
    if (updates.inputManualStrength !== undefined) {
        updates.inputTargetStrength = updates.inputManualStrength;
    } else if (updates.selectConcreteClass !== undefined && updates.selectConcreteClass !== "Personalizado") {
        const match = String(updates.selectConcreteClass).match(/\d+/);
        if (match) {
            updates.inputTargetStrength = parseInt(match[0], 10);
        }
    }

    if (updates.selectNorma === "CIRSOC_201" || updates.selectNorma === "CODE_21_UNE") {
        if (typeof window.applyNormaUI === "function") {
            window.applyNormaUI(updates.selectNorma, { switchSieveSeries: true });
        } else {
            const normEl = document.getElementById("selectNorma");
            if (normEl) normEl.value = updates.selectNorma;
        }
        triggeredChange = true;
    }

    // Simple mappings for direct writable inputs (nunca sobrescribir inputs readonly de áridos)
    const simpleInputs = [
        "inputTargetStrength", "inputBatchVolume", "inputCustomCement",
        "inputCustomWC", "inputCustomBolomeyA",
        "densCement", "coefCement",
        "selectExposureClass", "selectCementCategory",
        "selectSieveSeries", "inputSlumpTarget", "inputAirPercentage"
    ];

    simpleInputs.forEach(id => {
        if (updates[id] !== undefined) {
            if (READONLY_AGGREGATE_IDS.has(id)) return;
            const el = document.getElementById(id);
            if (!el || el.readOnly || el.hasAttribute("readonly")) return;
            if (id === "selectExposureClass") {
                const curNorma = typeof window.getActiveNorma === "function" ? window.getActiveNorma() : "CIRSOC_201";
                if (curNorma !== "CIRSOC_201") return;
            }
            if (id === "inputBatchVolume" && typeof syncVolumeFields === "function") {
                const litersVal = parseSafeNumAI(updates[id], 80);
                if (litersVal > 0) syncVolumeFields(litersVal);
                const batchVolDisplay = document.getElementById("batchVolumeDisplay");
                if (batchVolDisplay) batchVolDisplay.innerText = String(updates[id]);
            } else {
                el.value = updates[id];
                if (id === "selectSieveSeries" && typeof updateSieveTableLabels === "function") {
                    updateSieveTableLabels();
                }
            }
            triggeredChange = true;
        }
    });



    // Special handling for dynamic additives list
    if (updates.additives && Array.isArray(updates.additives)) {
        additives = updates.additives.map((add, idx) => {
            // Find typeKey by matching name in PREDEFINED_ADDITIVES catalog
            let matchedKey = "personalizado";
            const normName = add.name.toLowerCase();
            Object.keys(PREDEFINED_ADDITIVES).forEach(key => {
                const spec = PREDEFINED_ADDITIVES[key];
                if (normName.includes(spec.name.toLowerCase()) || spec.name.toLowerCase().includes(normName)) {
                    matchedKey = key;
                }
            });
            
            const spec = PREDEFINED_ADDITIVES[matchedKey];
            return {
                id: `add_ai_${idx}_${Date.now()}`,
                typeKey: matchedKey,
                name: matchedKey === "personalizado" ? add.name : spec.name,
                dosage: add.dosage !== undefined ? add.dosage : spec.defaultDosage,
                minDosage: spec.minDosage,
                maxDosage: spec.maxDosage,
                density: add.density !== undefined ? add.density : spec.density,
                type: spec.type
            };
        });
        renderAdditivesList();
        triggeredChange = true;
    }

    if (triggeredChange) {
        // Trigger core engine recalculation
        calculateAndUpdate();
        
        // Append a small systemic notice bubble to the chat
        appendSystemNotice("⚙️ Ajustes aplicados al formulario y recalculados.");
    }
}

// Append bubble helpers (construcción DOM segura sin innerHTML)
function appendFormattedInlineMarkdown(parent, lineText) {
    const tokenRegex = /(\*\*[^*\n]+\*\*|(?<!\*)\*[^*\n]+\*(?!\*))/g;
    let lastIndex = 0;
    let match;
    while ((match = tokenRegex.exec(lineText)) !== null) {
        if (match.index > lastIndex) {
            parent.appendChild(document.createTextNode(lineText.slice(lastIndex, match.index)));
        }
        const tok = match[0];
        if (tok.startsWith("**") && tok.endsWith("**")) {
            const strong = document.createElement("strong");
            strong.textContent = tok.slice(2, -2);
            parent.appendChild(strong);
        } else {
            const em = document.createElement("em");
            em.textContent = tok.slice(1, -1);
            parent.appendChild(em);
        }
        lastIndex = tokenRegex.lastIndex;
    }
    if (lastIndex < lineText.length) {
        parent.appendChild(document.createTextNode(lineText.slice(lastIndex)));
    }
}

function hydrateInitialChatMarkdown(chatMessages) {
    if (!chatMessages) return;
    chatMessages.querySelectorAll(".chat-bubble p").forEach((p) => {
        if (p.children.length > 0) return;
        const raw = p.textContent || "";
        if (!raw.includes("*")) return;
        p.textContent = "";
        const lines = raw.split("\n");
        lines.forEach((line, idx) => {
            if (idx > 0) p.appendChild(document.createElement("br"));
            appendFormattedInlineMarkdown(p, line);
        });
    });
}

function renderSafeMarkdownParagraph(text) {
    const p = document.createElement("p");
    const lines = String(text ?? "").split("\n");
    lines.forEach((line, idx) => {
        if (idx > 0) p.appendChild(document.createElement("br"));
        appendFormattedInlineMarkdown(p, line);
    });
    return p;
}

function appendMessageBubble(sender, markdownText) {
    const chatMessages = document.getElementById("chatMessages");
    if (!chatMessages) return;
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${sender}`;
    bubble.appendChild(renderSafeMarkdownParagraph(markdownText));
    chatMessages.appendChild(bubble);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function appendSystemNotice(text) {
    const chatMessages = document.getElementById("chatMessages");
    if (!chatMessages) return;
    const notice = document.createElement("div");
    notice.style.fontSize = "0.75rem";
    notice.style.color = "var(--accent)";
    notice.style.backgroundColor = "rgba(16, 185, 129, 0.08)";
    notice.style.padding = "6px 12px";
    notice.style.borderRadius = "4px";
    notice.style.alignSelf = "center";
    notice.style.margin = "5px 0";
    notice.style.textAlign = "center";
    notice.innerText = text;
    
    chatMessages.appendChild(notice);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}
