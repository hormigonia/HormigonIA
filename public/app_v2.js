// Global Error Handling to show runtime errors as Toasts in the UI
window.onerror = function(message, source, lineno, colno, error) {
    const errorMsg = `JavaScript Error: ${message} (at ${source?.split('/').pop()}:${lineno}:${colno})`;
    console.error(errorMsg);
    setTimeout(() => {
        if (typeof showToast === "function") {
            showToast(errorMsg, "error", 15000);
        } else {
            alert(errorMsg);
        }
    }, 500);
    return false;
};

window.onunhandledrejection = function(event) {
    const errorMsg = `Promise Rejected: ${event.reason}`;
    console.error(errorMsg);
    setTimeout(() => {
        if (typeof showToast === "function") {
            showToast(errorMsg, "error", 15000);
        } else {
            alert(errorMsg);
        }
    }, 500);
};

window.CEMENT_K = window.CEMENT_K || { CPC40: 96, CPN50: 120, CPC30: 75, LC3: 85 };

let currentUserSession = null;
let curingInterval = null;
let curingMapInstance = null;
let curingMarkerInstance = null;
let activeSharedMixName = "";
let activeSharedMixId = "";
let isManualCementOverride = false;
let isInitializingApp = true;
let lastStrengthGoverningReason = "";

function updateTabVisibility() {
    const optTabBtn = document.querySelector('.nav-tab[data-tab="optimizacion-ia"]');
    const adminSoporteBtn = document.getElementById("tabNavAdminSoporte");
    
    const email = window.activeUser ? window.activeUser.toLowerCase().trim() : "";
    
    if (optTabBtn && optTabBtn.style.display === "none") {
        optTabBtn.style.display = "";
    }
    
    // Admin Support Tab Control
    const allowedAdminSupportEmails = ["aledflores@gmail.com", "hormixia@gmail.com"];
    if (adminSoporteBtn) {
        if (email && allowedAdminSupportEmails.includes(email)) {
            adminSoporteBtn.style.display = ""; // Show
        } else {
            adminSoporteBtn.style.display = "none"; // Hide
            if (adminSoporteBtn.classList.contains("active")) {
                const defaultTab = document.querySelector('.nav-tab[data-tab="laboratorio-hormigon"]');
                if (defaultTab) defaultTab.click();
            }
        }
    }
}

let _activeUser = null;
Object.defineProperty(window, "activeUser", {
    get: function() {
        return _activeUser;
    },
    set: function(val) {
        _activeUser = val;
        updateTabVisibility();
    },
    configurable: true
});


function parseNumInput(val, fallback = 0) {
    const parsed = parseOptionalNum(val);
    return parsed !== null ? parsed : fallback;
}

// Helper for Toast Notifications (construcción DOM segura sin innerHTML)
function showToast(message, type = 'success', duration = 3500) {
    let container = document.getElementById("toastContainer");
    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        container.className = "toast-container";
        document.body.appendChild(container);
    }
    
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    
    let icon = "✔️";
    if (type === 'error') icon = "❌";
    else if (type === 'info') icon = "ℹ️";
    else if (type === 'warning') icon = "⚠️";
    
    toast.appendChild(aridosEl("span", { style: { fontSize: "1.1rem" }, text: icon }));
    toast.appendChild(document.createTextNode(" "));
    toast.appendChild(aridosEl("span", { text: String(message ?? "") }));
    container.appendChild(toast);
    
    // Force reflow
    toast.offsetHeight;
    
    toast.classList.add("show");
    
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, duration);
}

// Helper for custom choice modal (construcción DOM segura sin innerHTML)
function showChoiceModal(title, message, option1Text, option2Text, callback) {
    const modalId = "customChoiceModal";
    let modal = document.getElementById(modalId);
    if (!modal) {
        modal = document.createElement("div");
        modal.id = modalId;
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            backdrop-filter: blur(5px);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 11000;
            opacity: 0;
            transition: opacity 0.25s ease;
        `;
        document.body.appendChild(modal);
    }

    clearDomNode(modal);

    const card = aridosEl("div", {
        style: {
            background: "#1e293b",
            border: "1px solid #334155",
            padding: "24px",
            borderRadius: "12px",
            width: "90%",
            maxWidth: "400px",
            boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
            textAlign: "center",
            color: "#f8fafc",
            transform: "scale(0.9)",
            transition: "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)"
        }
    });

    const cleanup = (val) => {
        modal.style.opacity = "0";
        if (modal.firstElementChild) modal.firstElementChild.style.transform = "scale(0.9)";
        setTimeout(() => {
            modal.style.display = "none";
            if (typeof callback === "function") callback(val);
        }, 250);
    };

    card.appendChild(aridosEl("h3", {
        style: { marginTop: "0", fontFamily: "'Outfit', sans-serif", fontSize: "1.1rem", color: "var(--accent)", fontWeight: "bold" },
        text: String(title ?? "")
    }));
    card.appendChild(aridosEl("p", {
        style: { fontSize: "0.85rem", color: "#94a3b8", lineHeight: "1.5", margin: "15px 0 25px 0", whiteSpace: "pre-line" },
        text: String(message ?? "")
    }));
    card.appendChild(aridosEl("div", { style: { display: "flex", gap: "12px", justifyContent: "center" } }, [
        aridosEl("button", {
            type: "button",
            id: "customChoiceBtn1",
            className: "btn btn-secondary",
            style: { flex: "1", height: "36px", fontSize: "0.8rem", cursor: "pointer", borderRadius: "6px" },
            text: String(option1Text ?? "Cancelar"),
            onClick: () => cleanup(false)
        }),
        aridosEl("button", {
            type: "button",
            id: "customChoiceBtn2",
            className: "btn btn-primary",
            style: { flex: "1", height: "36px", fontSize: "0.8rem", cursor: "pointer", borderRadius: "6px", backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#000", fontWeight: "bold" },
            text: String(option2Text ?? "Aceptar"),
            onClick: () => cleanup(true)
        })
    ]));

    modal.appendChild(card);
    modal.style.display = "flex";
    setTimeout(() => {
        modal.style.opacity = "1";
        if (modal.firstElementChild) modal.firstElementChild.style.transform = "scale(1)";
    }, 10);
}

// Bind to window for standard scripts integration
window.showToast = showToast;
window.showChoiceModal = showChoiceModal;

const POUR_DATE_GRACE_MINUTES = 5;

function formatLocalDateYYYYMMDD(d) {
    const dt = d instanceof Date ? d : new Date(d);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function formatLocalTimeHHMM(d) {
    const dt = d instanceof Date ? d : new Date(d);
    const hh = String(dt.getHours()).padStart(2, "0");
    const min = String(dt.getMinutes()).padStart(2, "0");
    return `${hh}:${min}`;
}

function computeDefaultFuturePourDateTime(now = new Date()) {
    const refNow = now instanceof Date ? new Date(now.getTime()) : new Date(now);
    const target = new Date(refNow.getTime() + 60 * 60 * 1000);
    target.setSeconds(0, 0);
    const rem = target.getMinutes() % 15;
    if (rem !== 0) {
        target.setMinutes(target.getMinutes() + (15 - rem));
    }
    return {
        dateStr: formatLocalDateYYYYMMDD(target),
        timeStr: formatLocalTimeHHMM(target),
        todayStr: formatLocalDateYYYYMMDD(refNow)
    };
}

function isPourDateTimeExpired(dateStr, timeStr, now = new Date(), graceMin = POUR_DATE_GRACE_MINUTES) {
    if (!dateStr || typeof dateStr !== "string") return true;
    const cleanDate = dateStr.trim();
    const cleanTime = (timeStr && typeof timeStr === "string") ? timeStr.trim() : "00:00";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return true;
    if (!/^\d{2}:\d{2}/.test(cleanTime)) return true;
    const selectedDateTime = new Date(`${cleanDate}T${cleanTime.slice(0, 5)}:00`);
    if (Number.isNaN(selectedDateTime.getTime())) return true;
    const refNow = now instanceof Date ? now : new Date(now);
    if (Number.isNaN(refNow.getTime())) return false;
    const graceMs = Math.max(0, Number(graceMin) || 0) * 60 * 1000;
    return selectedDateTime.getTime() < (refNow.getTime() - graceMs);
}

function isProduccionTabActive() {
    const tab = document.getElementById("tab-produccion");
    return Boolean(tab && tab.classList.contains("active"));
}

function normalizeForecastDateTimeSilent({ forceFuture = false, now = new Date() } = {}) {
    const dateInput = document.getElementById("inputForecastDate");
    const timeInput = document.getElementById("inputForecastTime");
    if (!dateInput) return false;

    const { dateStr, timeStr, todayStr } = computeDefaultFuturePourDateTime(now);
    dateInput.min = todayStr;

    const dateVal = String(dateInput.value || "").trim();
    const timeVal = timeInput ? String(timeInput.value || "").trim() : "00:00";
    const missing = !dateVal || (timeInput && !timeVal);
    const expired = !missing && isPourDateTimeExpired(dateVal, timeVal, now, POUR_DATE_GRACE_MINUTES);

    if (forceFuture || missing || expired) {
        dateInput.value = dateStr;
        if (timeInput) timeInput.value = timeStr;
        return true;
    }
    return false;
}

function validateForecastDateTimeExplicit({ notify = true, now = new Date() } = {}) {
    const dateInput = document.getElementById("inputForecastDate");
    const timeInput = document.getElementById("inputForecastTime");
    const dateVal = String(dateInput?.value || "").trim();
    const timeVal = String(timeInput?.value || "").trim();

    if (!dateVal || !timeVal) {
        if (notify) {
            showToast("⚠️ Indicá la Fecha y Hora prevista de colada antes de continuar.", "warning");
            if (typeof showProduccionWeatherPendingHint === "function") {
                showProduccionWeatherPendingHint("Ingresá Fecha y Hora prevista de colada y volvé a confirmar.");
            }
        }
        return { valid: false, reason: "missing" };
    }

    if (isPourDateTimeExpired(dateVal, timeVal, now, POUR_DATE_GRACE_MINUTES)) {
        if (notify) {
            showToast("⚠️ La fecha y hora de la colada no pueden ser inferiores a la hora actual.", "warning");
            if (typeof showProduccionWeatherPendingHint === "function") {
                showProduccionWeatherPendingHint("⚠️ La fecha y hora de la colada no pueden ser inferiores a la hora actual. Ajustalas y volvé a confirmar.");
            }
        }
        return { valid: false, reason: "expired" };
    }

    return { valid: true, dateVal, timeVal };
}

window.computeDefaultFuturePourDateTime = computeDefaultFuturePourDateTime;
window.isPourDateTimeExpired = isPourDateTimeExpired;
window.normalizeForecastDateTimeSilent = normalizeForecastDateTimeSilent;
window.validateForecastDateTimeExplicit = validateForecastDateTimeExplicit;

function initCuringCountdown() {
    const startTimeStr = localStorage.getItem("curingStartTime");
    const durationStr = localStorage.getItem("curingDurationMs");
    if (!startTimeStr || !durationStr) return;

    const startTime = parseInt(startTimeStr);
    const duration = parseInt(durationStr);
    
    // Set active badge at top levels if they are in DOM
    const activeBadge = document.getElementById("activeCuringStatusBadge");
    if (activeBadge) activeBadge.classList.remove("hidden");

    startCountdownLoop(startTime, duration);
}

function startCountdownLoop(startTime, duration) {
    if (curingInterval) clearInterval(curingInterval);

    function update() {
        const timerDisplay = document.getElementById("curingTimerDisplay");
        const progressBar = document.getElementById("curingProgressBar");
        const container = document.getElementById("curingCountdownContainer");
        const btn = document.getElementById("btnStartProduction");
        const activeBadge = document.getElementById("activeCuringStatusBadge");

        const elapsed = Date.now() - startTime;
        const remaining = duration - elapsed;

        if (container) container.classList.remove("hidden");
        if (btn) {
            btn.innerText = "🛑 Reiniciar Curado";
            btn.classList.remove("btn-success");
            btn.classList.add("btn-secondary");
        }
        if (activeBadge) activeBadge.classList.remove("hidden");

        if (remaining <= 0) {
            clearInterval(curingInterval);
            curingInterval = null;
            if (timerDisplay) timerDisplay.innerText = "¡Curado Completado! ✅";
            if (progressBar) progressBar.style.width = "100%";
            if (activeBadge) {
                activeBadge.innerText = "Curado Finalizado";
                activeBadge.style.backgroundColor = "var(--primary)";
            }
            localStorage.removeItem("curingStartTime");
            localStorage.removeItem("curingDurationMs");
            
            if ("Notification" in window && Notification.permission === "granted") {
                new Notification("HormigónIA - Curado Completo", {
                    body: "El período sugerido de curado húmedo ha concluido con éxito.",
                    icon: "/icon-192.png"
                });
            }
        } else {
            const secs = Math.floor(remaining / 1000);
            const days = Math.floor(secs / (24 * 3600));
            const hours = Math.floor((secs % (24 * 3600)) / 3600);
            const mins = Math.floor((secs % 3600) / 60);
            const remainingSecs = secs % 60;

            if (timerDisplay) {
                timerDisplay.innerText = `${days}d ${hours}h ${mins}m ${remainingSecs}s`;
            }
            if (progressBar) {
                const pct = Math.min(100, (elapsed / duration) * 100);
                progressBar.style.width = `${pct}%`;
            }
        }
    }

    update();
    curingInterval = setInterval(update, 1000);
}

function handleStartProductionClick(e) {
    const btn = e.currentTarget;
    if (localStorage.getItem("curingStartTime")) {
        if (curingInterval) clearInterval(curingInterval);
        curingInterval = null;
        localStorage.removeItem("curingStartTime");
        localStorage.removeItem("curingDurationMs");
        const container = document.getElementById("curingCountdownContainer");
        if (container) container.classList.add("hidden");
        const activeBadge = document.getElementById("activeCuringStatusBadge");
        if (activeBadge) activeBadge.classList.add("hidden");
        btn.innerText = "🚀 Iniciar Producción";
        btn.classList.remove("btn-secondary");
        btn.classList.add("btn-success");
        showToast("Cronómetro de curado detenido correctamente.", "info");
    } else {
        const dateEl = document.getElementById("inputForecastDate");
        if (dateEl && dateEl.value) {
            const check = validateForecastDateTimeExplicit({ notify: true });
            if (!check.valid) return;
        }
        const days = parseOptionalNum(btn.dataset.days) || 7.0;
        const durationMs = days * 24 * 3600 * 1000;
        const startTime = Date.now();
        localStorage.setItem("curingStartTime", startTime);
        localStorage.setItem("curingDurationMs", durationMs);
        startCountdownLoop(startTime, durationMs);

        if (lastWeatherData && window.ProduccionHistoryStore && typeof window.ProduccionHistoryStore.saveProduccionRecordAsync === "function") {
            const mixName = document.getElementById("activeMixNameDisplay")?.textContent?.trim() || "";
            window.ProduccionHistoryStore.saveProduccionRecordAsync({
                tipo_ensayo: "plan_curado",
                estado: "validado",
                pour_date: document.getElementById("inputForecastDate")?.value || new Date().toISOString().slice(0, 10),
                mix_name: mixName,
                concrete_class: `H-${document.getElementById("inputTargetStrength")?.value || "21"}`,
                inputs: {
                    lat: lastLocationData?.lat ?? null,
                    lon: lastLocationData?.lon ?? null,
                    displayName: lastLocationData?.displayName || "",
                    date: document.getElementById("inputForecastDate")?.value || "",
                    time: document.getElementById("inputForecastTime")?.value || ""
                },
                resultados: lastWeatherData,
                warnings: Array.isArray(lastWeatherData.warnings) ? lastWeatherData.warnings : []
            }, { proyecto: mixName || "Obra Personal" }).catch(() => {});
        }
        
        if ("Notification" in window && Notification.permission === "granted") {
            new Notification("HormigónIA - Curado Iniciado", {
                body: `Se ha iniciado el cronómetro de curado de ${days} días.`,
                icon: "/icon-192.png"
            });
        }
    }
}

function buildServerErrorBannerNode() {
    return aridosEl("div", {
        style: {
            marginBottom: "12px",
            padding: "14px 18px",
            fontSize: "0.85rem",
            borderRadius: "8px",
            borderLeft: "5px solid var(--error)",
            backgroundColor: "rgba(239, 68, 68, 0.15)",
            color: "var(--text)",
            lineHeight: "1.5",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)"
        }
    }, [
        document.createTextNode("⚠️ "),
        aridosEl("strong", { text: "Servicio temporalmente no disponible:" }),
        document.createTextNode(" No se pudo conectar con el servidor de cálculo de dosificación. Por favor, verifique su conexión a internet e intente de nuevo en unos minutos. Si el inconveniente persiste, contacte al soporte técnico de la plataforma.")
    ]);
}

function showServerErrorOverlay() {
    const els = ["resCement", "resWaterCorrected", "resWaterTheoretical", "resSand", "resSandRatio", "resGravilla", "resGravillaRatio", "resGrava", "resGravaRatio", "resGrava2", "resGrava2Ratio", "resLarrardMPT", "resLarrardMFP", "resSlump", "resMF", "resTotalDiff"];
    els.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = "---";
    });

    const manualAlertsDiv = document.getElementById("manualDesignAlerts");
    if (manualAlertsDiv) {
        clearDomNode(manualAlertsDiv);
        manualAlertsDiv.appendChild(buildServerErrorBannerNode());
        manualAlertsDiv.style.display = "block";
    }

    let globalBanner = document.getElementById("globalServerErrorBanner");
    if (!globalBanner) {
        globalBanner = document.createElement("div");
        globalBanner.id = "globalServerErrorBanner";
        globalBanner.style.cssText = "margin: 10px 20px 0 20px;";
        const mainEl = document.querySelector(".app-main") || document.body;
        if (mainEl.parentNode) {
            mainEl.parentNode.insertBefore(globalBanner, mainEl);
        }
    }
    clearDomNode(globalBanner);
    globalBanner.appendChild(buildServerErrorBannerNode());
    globalBanner.style.display = "block";

    if (typeof showToast === "function") {
        showToast("Error de conexión con el servidor de dosificación. Verifique su internet.", "error", 6000);
    }
}

function hideServerErrorOverlay() {
    const globalBanner = document.getElementById("globalServerErrorBanner");
    if (globalBanner) {
        clearDomNode(globalBanner);
        globalBanner.style.display = "none";
    }
}

let authMode = "signin"; // "signin" or "signup"

function initLoginSystem() {
    const btnAuthModal = document.getElementById("btnAuthModal");
    const btnCloseAuthModal = document.getElementById("btnCloseAuthModal");
    const authForm = document.getElementById("authForm");
    const btnToggleAuthMode = document.getElementById("btnToggleAuthMode");
    const authModalTitle = document.getElementById("authModalTitle");
    const authModalSubtitle = document.getElementById("authModalSubtitle");
    const groupConfirmPassword = document.getElementById("groupConfirmPassword");
    const btnSubmitAuth = document.getElementById("btnSubmitAuth");
    const authErrorMsg = document.getElementById("authErrorMsg");
    const authSuccessMsg = document.getElementById("authSuccessMsg");
    const btnGoogleAuth = document.getElementById("btnGoogleAuth");
    const btnLogout = document.getElementById("btnLogout");
    const userProfileWidget = document.getElementById("userProfileWidget");
    const userNameLabel = document.getElementById("userNameLabel");
    const userAvatarCircle = document.getElementById("userAvatarCircle");
    const authModal = document.getElementById("authModal");

    const setupAuthListeners = () => {
        const profileDetails = document.getElementById("userProfileDetailsContainer");
        const authOfflineAndForms = document.getElementById("authOfflineAndFormsContainer");
        
        if (window.supabase) {
            window.onAuthStateChange((event, session) => {
                currentUserSession = session;
                if (session) {
                    activeUser = session.user.email;
                    const localRole = localStorage.getItem("hormigonia_user_role_" + activeUser);
                    const dbRole = session.user.user_metadata?.role;
                    const userRole = localRole || dbRole || "completo";
                    localStorage.setItem("hormigonia_user_role_" + activeUser, userRole);
                    if (document.getElementById("selectUserProfileRole")) {
                        document.getElementById("selectUserProfileRole").value = userRole;
                    }
                    if (document.getElementById("selectUnifiedRole")) {
                        document.getElementById("selectUnifiedRole").value = userRole;
                    }
                    applyUserProfileFilter(userRole);
                    
                    // Sync to Supabase if it differs or is not present in metadata
                    if (dbRole !== userRole && window.supabase) {
                        window.supabase.auth.updateUser({
                            data: { role: userRole }
                        }).catch(err => console.error("Error updating user role metadata:", err));
                    }

                    if (btnAuthModal) btnAuthModal.style.display = "none";
                    if (userProfileWidget) userProfileWidget.style.display = "flex";
                    if (userNameLabel) userNameLabel.innerText = activeUser.split("@")[0];
                    if (userAvatarCircle) {
                        userAvatarCircle.innerText = activeUser.charAt(0).toUpperCase();
                        let charSum = 0;
                        for (let i = 0; i < activeUser.length; i++) charSum += activeUser.charCodeAt(i);
                        userAvatarCircle.style.backgroundColor = `hsl(${charSum % 360}, 70%, 45%)`;
                    }
                    LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes_" + activeUser;
                    
                    if (profileDetails) profileDetails.style.display = "flex";
                    if (authOfflineAndForms) authOfflineAndForms.style.display = "none";

                    // Cerrar modal/overlay tras login o callback OAuth y limpiar tokens de la URL
                    if (authModal) {
                        authModal.open = false;
                        authModal.classList.remove("open");
                    }
                    const welcomeOv = document.getElementById("welcomeOverlay");
                    if (welcomeOv) {
                        welcomeOv.classList.remove("open");
                    }
                    if (typeof window.scrubOAuthCallbackUrl === "function") {
                        window.scrubOAuthCallbackUrl();
                    }
                } else {
                    activeUser = null;
                    const guestRole = localStorage.getItem("hormigonia_user_role_guest") || "completo";
                    if (document.getElementById("selectUnifiedRole")) {
                        document.getElementById("selectUnifiedRole").value = guestRole;
                    }
                    applyUserProfileFilter(guestRole);
                    
                    if (btnAuthModal) btnAuthModal.style.display = "inline-flex";
                    if (userProfileWidget) userProfileWidget.style.display = "none";
                    LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes";
                    
                    if (profileDetails) profileDetails.style.display = "none";
                    if (authOfflineAndForms) authOfflineAndForms.style.display = "block";
                }
                loadSavedMixes();
                window.dispatchEvent(new CustomEvent("hormigonia:auth-changed", { detail: { session: currentUserSession, activeUser } }));
            });
        } else {
            // Local fallback logic
            const savedUser = localStorage.getItem("hormigonmix_active_user");
            if (savedUser) {
                activeUser = savedUser;
                const userRole = localStorage.getItem("hormigonia_user_role_" + activeUser) || "completo";
                localStorage.setItem("hormigonia_user_role_" + activeUser, userRole);
                if (document.getElementById("selectUserProfileRole")) {
                    document.getElementById("selectUserProfileRole").value = userRole;
                }
                if (document.getElementById("selectUnifiedRole")) {
                    document.getElementById("selectUnifiedRole").value = userRole;
                }
                applyUserProfileFilter(userRole);
                
                if (btnAuthModal) btnAuthModal.style.display = "none";
                if (userProfileWidget) userProfileWidget.style.display = "flex";
                if (userNameLabel) userNameLabel.innerText = activeUser.split("@")[0];
                if (userAvatarCircle) {
                    userAvatarCircle.innerText = activeUser.charAt(0).toUpperCase();
                }
                LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes_" + activeUser;
                
                if (profileDetails) profileDetails.style.display = "flex";
                if (authOfflineAndForms) authOfflineAndForms.style.display = "none";
            } else {
                activeUser = null;
                const guestRole = localStorage.getItem("hormigonia_user_role_guest") || "completo";
                if (document.getElementById("selectUnifiedRole")) {
                    document.getElementById("selectUnifiedRole").value = guestRole;
                }
                applyUserProfileFilter(guestRole);
                
                if (btnAuthModal) btnAuthModal.style.display = "inline-flex";
                if (userProfileWidget) userProfileWidget.style.display = "none";
                LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes";
                
                if (profileDetails) profileDetails.style.display = "none";
                if (authOfflineAndForms) authOfflineAndForms.style.display = "block";
            }
            loadSavedMixes();
            window.dispatchEvent(new CustomEvent("hormigonia:auth-changed", { detail: { session: null, activeUser } }));
        }
    };

    let authListenersBound = false;
    const bindAuthListeners = () => {
        if (authListenersBound) return;
        authListenersBound = true;
        setupAuthListeners();
    };

    const shouldEagerInitAuth = Boolean(
        window.hasOAuthCallbackParams?.() ||
        window.hasStoredSupabaseSession?.() ||
        localStorage.getItem("hormigonmix_active_user")
    );

    if (window.supabase) {
        bindAuthListeners();
    } else if (!shouldEagerInitAuth) {
        // Visita anónima fría: no esperar ni descargar @supabase/supabase-js hasta que el usuario abra login
        activeUser = null;
        const guestRole = localStorage.getItem("hormigonia_user_role_guest") || "completo";
        if (document.getElementById("selectUnifiedRole")) {
            document.getElementById("selectUnifiedRole").value = guestRole;
        }
        applyUserProfileFilter(guestRole);
        if (btnAuthModal) btnAuthModal.style.display = "inline-flex";
        if (userProfileWidget) userProfileWidget.style.display = "none";
        LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes";
        const profileDetails = document.getElementById("userProfileDetailsContainer");
        const authOfflineAndForms = document.getElementById("authOfflineAndFormsContainer");
        if (profileDetails) profileDetails.style.display = "none";
        if (authOfflineAndForms) authOfflineAndForms.style.display = "block";
        window.addEventListener("hormigonia:supabase-ready", () => bindAuthListeners(), { once: true });
        window.dispatchEvent(new CustomEvent("hormigonia:auth-changed", { detail: { session: null, activeUser: null } }));
    } else {
        let attempts = 0;
        const checkSupabaseWithFallback = () => {
            if (window.supabase) {
                bindAuthListeners();
            } else if (attempts < 60) { // 3 seconds max
                attempts++;
                setTimeout(checkSupabaseWithFallback, 50);
            } else {
                console.warn("Supabase not detected, initializing local fallback auth.");
                bindAuthListeners();
            }
        };
        checkSupabaseWithFallback();
    }

    // Modal triggers
    if (btnAuthModal) {
        btnAuthModal.addEventListener("click", () => {
            window.ensureSupabaseReady?.();
            if (authModal) {
                authModal.open = true;
                authModal.classList.add("open");
                const profileDetails = document.getElementById("userProfileDetailsContainer");
                const authOfflineAndForms = document.getElementById("authOfflineAndFormsContainer");
                if (profileDetails) profileDetails.style.display = "none";
                if (authOfflineAndForms) authOfflineAndForms.style.display = "block";
            }
            if (authErrorMsg) authErrorMsg.style.display = "none";
            if (authSuccessMsg) authSuccessMsg.style.display = "none";
        });
    }
    
    if (userProfileWidget) {
        userProfileWidget.style.cursor = "pointer";
        userProfileWidget.addEventListener("click", (e) => {
            if (e.target.id === "btnLogout") return;
            
            if (authModal) {
                authModal.open = true;
                authModal.classList.add("open");
                const profileDetails = document.getElementById("userProfileDetailsContainer");
                const authOfflineAndForms = document.getElementById("authOfflineAndFormsContainer");
                if (profileDetails) profileDetails.style.display = "flex";
                if (authOfflineAndForms) authOfflineAndForms.style.display = "none";
                
                // Populate session fields in modal
                const modalUserName = document.getElementById("modalUserName");
                const modalUserAvatar = document.getElementById("modalUserAvatar");
                if (modalUserName) modalUserName.innerText = activeUser || "Usuario Local";
                if (modalUserAvatar && activeUser) {
                    modalUserAvatar.innerText = activeUser.charAt(0).toUpperCase();
                    let charSum = 0;
                    for (let i = 0; i < activeUser.length; i++) charSum += activeUser.charCodeAt(i);
                    modalUserAvatar.style.backgroundColor = `hsl(${charSum % 360}, 70%, 45%)`;
                }
                
                const selectUserProfileRole = document.getElementById("selectUserProfileRole");
                if (selectUserProfileRole) {
                    selectUserProfileRole.value = localStorage.getItem("hormigonia_user_role_" + activeUser) || "completo";
                }
            }
        });
    }

    if (btnCloseAuthModal) {
        btnCloseAuthModal.addEventListener("click", () => {
            if (authModal) {
                authModal.open = false;
                authModal.classList.remove("open");
            }
        });
    }

    // Mode toggling
    if (btnToggleAuthMode) {
        btnToggleAuthMode.addEventListener("click", () => {
            if (authErrorMsg) authErrorMsg.style.display = "none";
            if (authSuccessMsg) authSuccessMsg.style.display = "none";
            
            if (authMode === "signin") {
                authMode = "signup";
                if (authModalTitle) authModalTitle.innerText = "Registrarse";
                if (authModalSubtitle) authModalSubtitle.innerText = "Creá una cuenta en HormigonIA para sincronizar tus mezclas.";
                if (groupConfirmPassword) groupConfirmPassword.style.display = "block";
                if (document.getElementById("groupAuthRole")) document.getElementById("groupAuthRole").style.display = "block";
                if (btnSubmitAuth) btnSubmitAuth.innerText = "Registrarse";
                btnToggleAuthMode.innerText = "¿Ya tenés cuenta? Iniciá Sesión";
            } else {
                authMode = "signin";
                if (authModalTitle) authModalTitle.innerText = "Iniciar Sesión";
                if (authModalSubtitle) authModalSubtitle.innerText = "Accedé a tu cuenta de HormigonIA para sincronizar tus dosificaciones.";
                if (groupConfirmPassword) groupConfirmPassword.style.display = "none";
                if (document.getElementById("groupAuthRole")) document.getElementById("groupAuthRole").style.display = "none";
                if (btnSubmitAuth) btnSubmitAuth.innerText = "Entrar";
                btnToggleAuthMode.innerText = "¿No tenés cuenta? Registrate";
            }
        });
    }

    // Form submission
    if (authForm) {
        authForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (authErrorMsg) authErrorMsg.style.display = "none";
            if (authSuccessMsg) authSuccessMsg.style.display = "none";

            const email = document.getElementById("inputAuthEmail").value.trim();
            const password = document.getElementById("inputAuthPassword").value;
            const confirmPassword = document.getElementById("inputAuthConfirmPassword") ? document.getElementById("inputAuthConfirmPassword").value : "";

            if (!email || !password) return;

            if (authMode === "signup" && password !== confirmPassword) {
                if (authErrorMsg) {
                    authErrorMsg.innerText = "Las contraseñas no coinciden.";
                    authErrorMsg.style.display = "block";
                }
                return;
            }

            const selectedRole = (authMode === "signup" && document.getElementById("selectAuthRole")?.value)
                ? document.getElementById("selectAuthRole").value
                : (document.getElementById("selectUnifiedRole")?.value || "completo");
            // Pre-save the chosen role locally for this email to prevent race conditions during sign-in
            localStorage.setItem("hormigonia_user_role_" + email, selectedRole);
            if (document.getElementById("selectUserProfileRole")) {
                document.getElementById("selectUserProfileRole").value = selectedRole;
            }
            applyUserProfileFilter(selectedRole);

            const sb = window.ensureSupabaseReady ? await window.ensureSupabaseReady() : window.supabase;
            if (sb) {
                try {
                    if (btnSubmitAuth) {
                        btnSubmitAuth.disabled = true;
                        btnSubmitAuth.innerText = "Cargando...";
                    }

                    if (authMode === "signin") {
                        await window.signIn(email, password);
                        if (authModal) authModal.classList.remove("open");
                    } else {
                        await window.signUp(email, password, selectedRole);
                        if (authSuccessMsg) {
                            authSuccessMsg.innerText = "¡Registro enviado! Te enviamos un correo de confirmación.";
                            authSuccessMsg.style.display = "block";
                        }
                    }
                } catch (err) {
                    if (authErrorMsg) {
                        authErrorMsg.innerText = err.message || "Error al procesar la solicitud.";
                        authErrorMsg.style.display = "block";
                    }
                } finally {
                    if (btnSubmitAuth) {
                        btnSubmitAuth.disabled = false;
                        btnSubmitAuth.innerText = authMode === "signin" ? "Entrar" : "Registrarse";
                    }
                }
            } else {
                if (authErrorMsg) {
                    authErrorMsg.innerText = "Servicio de autenticación en la nube no disponible en este entorno. Podés trabajar en modo Local.";
                    authErrorMsg.style.display = "block";
                }
                showToast("Servicio de autenticación no disponible. Continuando en modo Local.", "warning");
            }
        });
    }

    // Google Authentication
    if (btnGoogleAuth) {
        btnGoogleAuth.addEventListener("click", async () => {
            const sb = window.ensureSupabaseReady ? await window.ensureSupabaseReady() : window.supabase;
            if (sb) {
                try {
                    await window.signInWithGoogle();
                } catch (err) {
                    if (authErrorMsg) {
                        authErrorMsg.innerText = "Error de autenticación con Google: " + err.message;
                        authErrorMsg.style.display = "block";
                    } else {
                        showToast("Error de autenticación con Google: " + err.message, "error");
                    }
                }
            } else {
                const msg = "Inicio de sesión con Google no disponible en este entorno (Supabase no configurado).";
                if (authErrorMsg) {
                    authErrorMsg.innerText = msg;
                    authErrorMsg.style.display = "block";
                }
                showToast(msg, "warning");
            }
        });
    }

    // Logout
    if (btnLogout) {
        btnLogout.addEventListener("click", async (e) => {
            e.preventDefault();
            if (window.supabase) {
                try {
                    await window.signOut();
                    showToast("Sesión cerrada correctamente.", "info");
                } catch (err) {
                    alert("Error al cerrar sesión: " + err.message);
                }
            } else {
                localStorage.removeItem("hormigonmix_active_user");
                activeUser = null;
                if (btnAuthModal) btnAuthModal.style.display = "inline-flex";
                if (userProfileWidget) userProfileWidget.style.display = "none";
                LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes";
                loadSavedMixes();
                window.dispatchEvent(new CustomEvent("hormigonia:auth-changed", { detail: { session: null, activeUser: null } }));
                showToast("Sesión cerrada correctamente.", "info");
            }
        });
    }
}


// CORE ENGINE - HORMIGONIA (LARRARD INTEGRATED)

// Concrete Classes defaults for rational design
const CONCRETE_CLASSES = {
    "H8": { fce: 8, bolomeyA: 16.0, slump: 3.0 },
    "H15": { fce: 15, bolomeyA: 14.5, slump: 6.0 },
    "H20": { fce: 20, bolomeyA: 13.5, slump: 7.0 },
    "H21": { fce: 21, bolomeyA: 13.0, slump: 8.0 },
    "H25": { fce: 25, bolomeyA: 12.5, slump: 9.0 },
    "H30": { fce: 30, bolomeyA: 12.0, slump: 10.0 },
    "H35": { fce: 35, bolomeyA: 11.5, slump: 12.0 },
    "H38": { fce: 38, bolomeyA: 11.0, slump: 13.0 },
    "H40": { fce: 40, bolomeyA: 10.5, slump: 14.0 },
    "H45": { fce: 45, bolomeyA: 10.0, slump: 15.0 }
};

// Sieve Sizes for ASTM series (mm)
// Sieve Sizes for ASTM series (mm)
const BASE_SIEVE_SIZES = [37.5, 25.0, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];
let SIEVE_SIZES = [...BASE_SIEVE_SIZES];
const FM_SIEVES = [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];
const STANDARD_CEMENT_K = { CPC40: 96, CPN50: 120, CPC30: 75, LC3: 85 };
let aridosLotMeta = { lastMoistureUpdatedAt: null };

const SIEVE_SERIES_LABELS = {
    "ASTM": {
        "75.0": '3"', "63.0": '2 1/2"', "50.0": '2"', "40.0": '1.6"', "37.5": '1 1/2"',
        "31.5": '1 1/4"', "25.0": '1"', "22.4": '7/8"', "19.0": '3/4"', "16.0": '5/8"',
        "12.5": '1/2"', "9.5": '3/8"', "8.0": '5/16"', "5.6": '0.22"', "4.75": 'N° 4',
        "4.0": 'N° 5', "2.36": 'N° 8', "2.0": 'N° 10', "1.18": 'N° 16', "1.0": 'N° 18',
        "0.6": 'N° 30', "0.5": 'N° 35', "0.3": 'N° 50', "0.25": 'N° 60', "0.15": 'N° 100',
        "0.125": 'N° 120', "0.075": 'N° 200', "0.063": 'N° 230', "0.0": "Fondo (Pan)"
    },
    "IRAM": {
        "75.0": "75,0 mm", "63.0": "63,0 mm", "50.0": "50,0 mm", "40.0": "40,0 mm", "37.5": "37,5 mm",
        "31.5": "31,5 mm", "25.0": "25,0 mm", "22.4": "22,4 mm", "19.0": "19,0 mm", "16.0": "16,0 mm",
        "12.5": "12,5 mm", "9.5": "9,50 mm", "8.0": "8,00 mm", "5.6": "5,60 mm", "4.75": "4,75 mm",
        "4.0": "4,00 mm", "2.36": "2,36 mm", "2.0": "2,00 mm", "1.18": "1,18 mm", "1.0": "1,00 mm",
        "0.6": "600 μm", "0.5": "500 μm", "0.3": "300 μm", "0.25": "250 μm", "0.15": "150 μm",
        "0.125": "125 μm", "0.075": "75 μm", "0.063": "63 μm", "0.0": "Fondo"
    },
    "UNE": {
        "75.0": "75,0 mm", "63.0": "63,0 mm", "50.0": "50,0 mm", "40.0": "40,0 mm", "37.5": "37,5 mm",
        "31.5": "31,5 mm", "25.0": "25,0 mm", "22.4": "22,4 mm", "19.0": "20,0 mm", "16.0": "16,0 mm",
        "12.5": "12,5 mm", "9.5": "10,0 mm", "8.0": "8,00 mm", "5.6": "5,60 mm", "4.75": "5,00 mm",
        "4.0": "4,00 mm", "2.36": "2,00 mm", "2.0": "2,00 mm", "1.18": "1,00 mm", "1.0": "1,00 mm",
        "0.6": "0,50 mm", "0.5": "0,50 mm", "0.3": "0,25 mm", "0.25": "0,25 mm", "0.15": "0,125 mm",
        "0.125": "0,125 mm", "0.075": "0,063 mm", "0.063": "0,063 mm", "0.0": "Fondo"
    },
    "ISO": {
        "75.0": "75,0 mm", "63.0": "63,0 mm", "50.0": "50,0 mm", "40.0": "40,0 mm", "37.5": "37,5 mm",
        "31.5": "31,5 mm", "25.0": "25,0 mm", "22.4": "22,4 mm", "19.0": "20,0 mm", "16.0": "16,0 mm",
        "12.5": "12,5 mm", "9.5": "10,0 mm", "8.0": "8,00 mm", "5.6": "5,60 mm", "4.75": "5,00 mm",
        "4.0": "4,00 mm", "2.36": "2,00 mm", "2.0": "2,00 mm", "1.18": "1,00 mm", "1.0": "1,00 mm",
        "0.6": "500 μm", "0.5": "500 μm", "0.3": "250 μm", "0.25": "250 μm", "0.15": "125 μm",
        "0.125": "125 μm", "0.075": "63 μm", "0.063": "63 μm", "0.0": "Fondo"
    },
    "ACI": {
        "75.0": "3 in. (75 mm)", "63.0": "2.5 in. (63 mm)", "50.0": "2 in. (50 mm)", "40.0": "1.6 in. (40 mm)",
        "37.5": "1-1/2 in. (37.5 mm)", "31.5": "1.25 in. (31.5 mm)", "25.0": "1 in. (25.0 mm)",
        "22.4": "7/8 in. (22.4 mm)", "19.0": "3/4 in. (19.0 mm)", "16.0": "5/8 in. (16.0 mm)",
        "12.5": "1/2 in. (12.5 mm)", "9.5": "3/8 in. (9.5 mm)", "8.0": "5/16 in. (8.0 mm)",
        "5.6": "0.22 in. (5.6 mm)", "4.75": "No. 4 (4.75 mm)", "4.0": "No. 5 (4.0 mm)",
        "2.36": "No. 8 (2.36 mm)", "2.0": "No. 10 (2.0 mm)", "1.18": "No. 16 (1.18 mm)",
        "1.0": "No. 18 (1.0 mm)", "0.6": "No. 30 (600 μm)", "0.5": "No. 35 (500 μm)",
        "0.3": "No. 50 (300 μm)", "0.25": "No. 60 (250 μm)", "0.15": "No. 100 (150 μm)",
        "0.125": "No. 120 (125 μm)", "0.075": "No. 200 (75 μm)", "0.063": "No. 230 (63 μm)",
        "0.0": "Pan (Fondo)"
    }
};

// Abaco 1: Water Demand Lookup Grid (MF vs Slump)
// Columns: Slump [2, 5, 10, 15, 20] cm
// Rows: MF [3.0, 4.0, 5.0, 6.0, 6.5]
const ABACO1_GRID = {
    mfValues: [3.0, 4.0, 5.0, 6.0, 6.5],
    slumpValues: [2, 5, 10, 15, 20],
    data: [
        [204, 218, 234, 244, 250], // MF 3.0
        [174, 187, 202, 212, 220], // MF 4.0
        [151, 164, 178, 188, 195], // MF 5.0
        [134, 145, 156, 165, 172], // MF 6.0
        [127, 138, 148, 157, 163]  // MF 6.5
    ]
};

// State Variables
let chartInstance = null;
let currentChartMode = 'sieves'; // 'sieves' or 'larrard'
let lastCalculatedPassingSand = [];
let lastCalculatedPackingPoints = [];
let lastCalculatedPassingGravilla = [];
let lastCalculatedPassingGrava = [];
let lastCalculatedPassingGrava2 = [];
let sandRatio = 0.40;
let stoneRatio = 0.60;
let gravillaRatio = 0.30;
let gravaRatio = 0.30;
let grava2Ratio = 0.20;
let currentClimateTemp = 20; // Default temperature (20°C)
let lastLocationData = { lat: null, lon: null, displayName: "" };
let lastWeatherData = null;

// History Management (Undo / Redo)
let isRestoringHistory = false;

const historyManager = {
    config: {
        undo: [],
        redo: [],
        lastState: null,
        getState: function() {
            return {
                designMethod: document.getElementById("selectDesignMethod").value,
                customCement: document.getElementById("inputCustomCement").value,
                customWC: document.getElementById("inputCustomWC").value,
                customBolomeyA: document.getElementById("inputCustomBolomeyA").value,
                maxSieveSize: document.getElementById("inputMaxSieveSize").value,
                airPercentage: document.getElementById("inputAirPercentage").value,
                manualStrength: document.getElementById("inputTargetStrength") ? document.getElementById("inputTargetStrength").value : "21",
                cementCategory: document.getElementById("selectCementCategory").value
            };
        },
        restoreState: function(state) {
            if (!state) return;
            if (state.designMethod !== undefined && state.designMethod !== null) document.getElementById("selectDesignMethod").value = state.designMethod;
            if (state.customCement !== undefined && state.customCement !== null) document.getElementById("inputCustomCement").value = state.customCement;
            if (state.customWC !== undefined && state.customWC !== null) document.getElementById("inputCustomWC").value = state.customWC;
            if (state.customBolomeyA !== undefined && state.customBolomeyA !== null) document.getElementById("inputCustomBolomeyA").value = state.customBolomeyA;
            if (state.maxSieveSize !== undefined && state.maxSieveSize !== null) document.getElementById("inputMaxSieveSize").value = state.maxSieveSize;
            if (state.airPercentage !== undefined && state.airPercentage !== null) document.getElementById("inputAirPercentage").value = state.airPercentage;
            const targetStrEl = document.getElementById("inputTargetStrength");
            if (targetStrEl && state.manualStrength !== undefined && state.manualStrength !== null) targetStrEl.value = state.manualStrength;
            if (state.cementCategory !== undefined && state.cementCategory !== null) document.getElementById("selectCementCategory").value = state.cementCategory;
        }
    },
    additives: {
        undo: [],
        redo: [],
        lastState: null,
        getState: function() {
            return JSON.parse(JSON.stringify(additives));
        },
        restoreState: function(state) {
            additives = JSON.parse(JSON.stringify(state));
            renderAdditivesList();
            checkSikaFumeVisibility();
        }
    },
    lab: {
        undo: [],
        redo: [],
        lastState: null,
        getState: function() {
            const sandSieves = Array.from(document.querySelectorAll(".sand-sieve")).map(el => el.value);
            const gravillaSieves = Array.from(document.querySelectorAll(".gravilla-sieve")).map(el => el.value);
            const gravaSieves = Array.from(document.querySelectorAll(".grava-sieve")).map(el => el.value);
            const grava2Sieves = Array.from(document.querySelectorAll(".grava2-sieve")).map(el => el.value);
            return {
                numAggregates: document.getElementById("selectNumAggregates") ? document.getElementById("selectNumAggregates").value : "3",
                sandSieves,
                gravillaSieves,
                gravaSieves,
                grava2Sieves,
                densCement: document.getElementById("densCement").value,
                coefCement: document.getElementById("coefCement").value,
                densSand: document.getElementById("densSand").value,
                coefSand: document.getElementById("coefSand").value,
                moistSand: document.getElementById("moistSand").value,
                absSand: document.getElementById("absSand").value,
                densGravilla: document.getElementById("densGravilla").value,
                coefGravilla: document.getElementById("coefGravilla").value,
                moistGravilla: document.getElementById("moistGravilla").value,
                absGravilla: document.getElementById("absGravilla").value,
                densGrava: document.getElementById("densGrava").value,
                coefGrava: document.getElementById("coefGrava").value,
                moistGrava: document.getElementById("moistGrava").value,
                absGrava: document.getElementById("absGrava").value,
                densGrava2: document.getElementById("densGrava2") ? document.getElementById("densGrava2").value : "1600",
                coefGrava2: document.getElementById("coefGrava2") ? document.getElementById("coefGrava2").value : "0.51",
                moistGrava2: document.getElementById("moistGrava2") ? document.getElementById("moistGrava2").value : "50",
                absGrava2: document.getElementById("absGrava2") ? document.getElementById("absGrava2").value : "0.5"
            };
        },
        restoreState: function(state) {
            if (!state) return;
            if (state.numAggregates && document.getElementById("selectNumAggregates")) {
                document.getElementById("selectNumAggregates").value = state.numAggregates;
                updateAggregatesSelectorUI();
            }
            const sandInputs = document.querySelectorAll(".sand-sieve");
            const gravillaInputs = document.querySelectorAll(".gravilla-sieve");
            const gravaInputs = document.querySelectorAll(".grava-sieve");
            const grava2Inputs = document.querySelectorAll(".grava2-sieve");
            
            if (state.sandSieves) {
                state.sandSieves.forEach((val, i) => { if (sandInputs[i]) sandInputs[i].value = val; });
            }
            if (state.gravillaSieves) {
                state.gravillaSieves.forEach((val, i) => { if (gravillaInputs[i]) gravillaInputs[i].value = val; });
            }
            if (state.gravaSieves) {
                state.gravaSieves.forEach((val, i) => { if (gravaInputs[i]) gravaInputs[i].value = val; });
            }
            if (state.grava2Sieves) {
                state.grava2Sieves.forEach((val, i) => { if (grava2Inputs[i]) grava2Inputs[i].value = val; });
            }
            
            if (state.densCement !== undefined && state.densCement !== null) document.getElementById("densCement").value = state.densCement;
            if (state.coefCement !== undefined && state.coefCement !== null) document.getElementById("coefCement").value = state.coefCement;
            if (state.densSand !== undefined && state.densSand !== null) document.getElementById("densSand").value = state.densSand;
            if (state.coefSand !== undefined && state.coefSand !== null) document.getElementById("coefSand").value = state.coefSand;
            if (state.moistSand !== undefined && state.moistSand !== null) document.getElementById("moistSand").value = state.moistSand;
            if (state.absSand !== undefined && state.absSand !== null) document.getElementById("absSand").value = state.absSand;
            
            if (state.densGravilla !== undefined && state.densGravilla !== null) document.getElementById("densGravilla").value = state.densGravilla;
            else if (state.densStone !== undefined && state.densStone !== null) document.getElementById("densGravilla").value = state.densStone;
            
            if (state.coefGravilla !== undefined && state.coefGravilla !== null) document.getElementById("coefGravilla").value = state.coefGravilla;
            else if (state.coefStone !== undefined && state.coefStone !== null) document.getElementById("coefGravilla").value = state.coefStone;
            
            if (state.moistGravilla !== undefined && state.moistGravilla !== null) document.getElementById("moistGravilla").value = state.moistGravilla;
            else if (state.moistStone !== undefined && state.moistStone !== null) document.getElementById("moistGravilla").value = state.moistStone;
            
            if (state.absGravilla !== undefined && state.absGravilla !== null) document.getElementById("absGravilla").value = state.absGravilla;
            else if (state.absStone !== undefined && state.absStone !== null) document.getElementById("absGravilla").value = state.absStone;
            
            if (state.densGrava !== undefined && state.densGrava !== null) document.getElementById("densGrava").value = state.densGrava;
            else if (state.densStone !== undefined && state.densStone !== null) document.getElementById("densGrava").value = state.densStone;
            
            if (state.coefGrava !== undefined && state.coefGrava !== null) document.getElementById("coefGrava").value = state.coefGrava;
            else if (state.coefStone !== undefined && state.coefStone !== null) document.getElementById("coefGrava").value = state.coefStone;
            
            if (state.moistGrava !== undefined && state.moistGrava !== null) document.getElementById("moistGrava").value = state.moistGrava;
            else if (state.moistStone !== undefined && state.moistStone !== null) document.getElementById("moistGrava").value = state.moistStone;
            
            if (state.absGrava !== undefined && state.absGrava !== null) document.getElementById("absGrava").value = state.absGrava;
            else if (state.absStone !== undefined && state.absStone !== null) document.getElementById("absGrava").value = state.absGrava;
            
            if (document.getElementById("densGrava2")) {
                if (state.densGrava2 !== undefined && state.densGrava2 !== null) document.getElementById("densGrava2").value = state.densGrava2;
                if (state.coefGrava2 !== undefined && state.coefGrava2 !== null) document.getElementById("coefGrava2").value = state.coefGrava2;
                if (state.moistGrava2 !== undefined && state.moistGrava2 !== null) document.getElementById("moistGrava2").value = state.moistGrava2;
                if (state.absGrava2 !== undefined && state.absGrava2 !== null) document.getElementById("absGrava2").value = state.absGrava2;
            }
        }
    }
};

function saveHistoryState(sectionKey) {
    if (isRestoringHistory) return;
    const sec = historyManager[sectionKey];
    const curr = sec.getState();
    
    if (sec.lastState === null) {
        sec.lastState = curr;
        return;
    }
    
    if (JSON.stringify(sec.lastState) !== JSON.stringify(curr)) {
        sec.undo.push(sec.lastState);
        if (sec.undo.length > 50) sec.undo.shift();
        sec.redo = []; // Clear redo on new action
        sec.lastState = curr;
        updateHistoryButtonsUI();
    }
}

function undoAction(sectionKey) {
    const sec = historyManager[sectionKey];
    if (sec.undo.length === 0) return;
    
    isRestoringHistory = true;
    const curr = sec.getState();
    const prev = sec.undo.pop();
    
    sec.restoreState(prev);
    sec.redo.push(curr);
    sec.lastState = prev;
    
    calculateAndUpdate();
    isRestoringHistory = false;
    updateHistoryButtonsUI();
}

function redoAction(sectionKey) {
    const sec = historyManager[sectionKey];
    if (sec.redo.length === 0) return;
    
    isRestoringHistory = true;
    const curr = sec.getState();
    const next = sec.redo.pop();
    
    sec.restoreState(next);
    sec.undo.push(curr);
    sec.lastState = next;
    
    calculateAndUpdate();
    isRestoringHistory = false;
    updateHistoryButtonsUI();
}

function updateHistoryButtonsUI() {
    ["config", "additives", "lab"].forEach(key => {
        const uBtn = document.getElementById(`btnUndo${key.charAt(0).toUpperCase() + key.slice(1)}`);
        const rBtn = document.getElementById(`btnRedo${key.charAt(0).toUpperCase() + key.slice(1)}`);
        if (uBtn) uBtn.disabled = (historyManager[key].undo.length === 0);
        if (rBtn) rBtn.disabled = (historyManager[key].redo.length === 0);
    });
}

function updateAggregatesSelectorUI() {
    const selectNumAgg = document.getElementById("selectNumAggregates");
    if (!selectNumAgg) return;
    
    const numAgg = parseInt(selectNumAgg.value);
    const table = document.getElementById("tableSieves");
    const thCoarse1 = document.getElementById("thCoarse1");
    const thCoarse2 = document.getElementById("thCoarse2");
    const thCoarse3 = document.getElementById("thCoarse3");
    
    const trLabGravilla = document.getElementById("trLabGravilla");
    const trLabGrava = document.getElementById("trLabGrava");
    const trLabGrava2 = document.getElementById("trLabGrava2");
    const lblLabGravilla = document.getElementById("lblLabGravilla");
    const lblTotalGrava2Sample = document.getElementById("lblTotalGrava2Sample");
    const wrapLotGrava = document.getElementById("wrapMixLotGrava");
    const wrapLotGrava2 = document.getElementById("wrapMixLotGrava2");
    const lblLotGravilla = document.getElementById("lblMixLotGravilla");
    
    if (table) {
        table.classList.remove("num-aggregates-2", "num-aggregates-3");
        if (numAgg === 2) {
            table.classList.add("num-aggregates-2");
        } else if (numAgg === 3) {
            table.classList.add("num-aggregates-3");
        }
    }
    
    if (numAgg === 2) {
        if (thCoarse1) thCoarse1.innerText = "Piedra (g)";
        if (thCoarse2) thCoarse2.style.display = "none";
        if (thCoarse3) thCoarse3.style.display = "none";
        
        if (lblLabGravilla) lblLabGravilla.innerText = "Piedra";
        if (lblLotGravilla) lblLotGravilla.innerText = "Piedra (Árido Grueso):";
        if (trLabGrava) trLabGrava.style.display = "none";
        if (trLabGrava2) trLabGrava2.style.display = "none";
        if (wrapLotGrava) wrapLotGrava.style.display = "none";
        if (wrapLotGrava2) wrapLotGrava2.style.display = "none";
        if (lblTotalGrava2Sample) lblTotalGrava2Sample.style.display = "none";
    } else if (numAgg === 3) {
        if (thCoarse1) thCoarse1.innerText = "Gravilla (g)";
        if (thCoarse2) {
            thCoarse2.style.display = "";
            thCoarse2.innerText = "Grava (g)";
        }
        if (thCoarse3) thCoarse3.style.display = "none";
        
        if (lblLabGravilla) lblLabGravilla.innerText = "Gravilla";
        if (lblLotGravilla) lblLotGravilla.innerText = "Gravilla:";
        if (trLabGrava) trLabGrava.style.display = "";
        if (trLabGrava2) trLabGrava2.style.display = "none";
        if (wrapLotGrava) wrapLotGrava.style.display = "";
        if (wrapLotGrava2) wrapLotGrava2.style.display = "none";
        if (lblTotalGrava2Sample) lblTotalGrava2Sample.style.display = "none";
    } else if (numAgg === 4) {
        if (thCoarse1) thCoarse1.innerText = "Gravilla (g)";
        if (thCoarse2) {
            thCoarse2.style.display = "";
            thCoarse2.innerText = "Grava 1 (g)";
        }
        if (thCoarse3) thCoarse3.style.display = "";
        
        if (lblLabGravilla) lblLabGravilla.innerText = "Gravilla";
        if (lblLotGravilla) lblLotGravilla.innerText = "Gravilla:";
        if (trLabGrava) trLabGrava.style.display = "";
        if (trLabGrava2) trLabGrava2.style.display = "";
        if (wrapLotGrava) wrapLotGrava.style.display = "";
        if (wrapLotGrava2) wrapLotGrava2.style.display = "";
        if (lblTotalGrava2Sample) lblTotalGrava2Sample.style.display = "";
    }
    if (typeof populateMixLotDropdowns === "function") {
        populateMixLotDropdowns();
    }
}

const PREDEFINED_ADDITIVES = {
    "sikacrete_plus": {
        name: "Sikacrete® PLUS",
        minDosage: 0.50,
        maxDosage: 0.90,
        defaultDosage: 0.65,
        density: 1.11,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 8.0 + (dosage - 0.5) * 10.0
    },
    "sikacrete_plast": {
        name: "Sikacrete® (Plastificante)",
        minDosage: 0.50,
        maxDosage: 1.20,
        defaultDosage: 0.65,
        density: 1.11,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 8.0 + (dosage - 0.5) * 5.71
    },
    "sikafume_silice": {
        name: "SikaFume® (Microsílice)",
        minDosage: 5.00,
        maxDosage: 10.00,
        defaultDosage: 8.00,
        density: 2.20,
        type: "fume",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    },
    "protex_plast_plus": {
        name: "PROTEX Plast Plus",
        minDosage: 0.20,
        maxDosage: 0.70,
        defaultDosage: 0.40,
        density: 1.03,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 10.0 + (dosage - 0.2) * 10.0
    },
    "protex_hidro": {
        name: "PROTEX Hidro (Líquido)",
        minDosage: 1.00,
        maxDosage: 3.00,
        defaultDosage: 2.00,
        density: 1.00,
        type: "hidrofugo",
        dosageBasis: "water",
        getReduction: (dosage) => 0
    },
    "protex_1": {
        name: "PROTEX 1 (Hidrófugo Pasta)",
        minDosage: 1.00,
        maxDosage: 3.00,
        defaultDosage: 2.00,
        density: 1.00,
        type: "hidrofugo",
        dosageBasis: "water",
        getReduction: (dosage) => 0
    },
    "protex_20_s_plus": {
        name: "PROTEX 20 S Plus",
        minDosage: 0.40,
        maxDosage: 0.70,
        defaultDosage: 0.50,
        density: 1.09,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 10.0 + (dosage - 0.4) * 16.67
    },
    "protex_19_s": {
        name: "PROTEX 19 S",
        minDosage: 0.30,
        maxDosage: 0.70,
        defaultDosage: 0.50,
        density: 1.05,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 8.0 + (dosage - 0.3) * 10.0
    },
    "protex_3": {
        name: "PROTEX 3 (Inc. Aire)",
        minDosage: 0.05,
        maxDosage: 0.15,
        defaultDosage: 0.10,
        density: 1.00,
        type: "air_entrainer",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    },
    "protex_2011": {
        name: "PROTEX 2011 (Superplast.)",
        minDosage: 0.40,
        maxDosage: 0.80,
        defaultDosage: 0.60,
        density: 1.10,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 18.0 + (dosage - 0.4) * 30.0
    },
    "protex_rapid_30sc": {
        name: "PROTEX Rapid 30SC",
        minDosage: 1.00,
        maxDosage: 2.50,
        defaultDosage: 1.50,
        density: 1.25,
        type: "accelerator",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    },
    "protex_bombeo": {
        name: "PROTEX Bombeo",
        minDosage: 0.30,
        maxDosage: 0.80,
        defaultDosage: 0.50,
        density: 1.08,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 8.0 + (dosage - 0.3) * 8.0
    },
    "protex_plast_50l": {
        name: "PROTEX Plast 50L",
        minDosage: 0.30,
        maxDosage: 0.70,
        defaultDosage: 0.50,
        density: 1.04,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 8.0 + (dosage - 0.3) * 10.0
    },
    "protex_frio_10": {
        name: "PROTEX Frio 10",
        minDosage: 1.00,
        maxDosage: 3.00,
        defaultDosage: 2.00,
        density: 1.20,
        type: "antifreeze",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    },
    "protex_retard": {
        name: "PROTEX Retard",
        minDosage: 0.20,
        maxDosage: 0.50,
        defaultDosage: 0.35,
        density: 1.05,
        type: "retarder",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    },
    "sika_plastiment_bv": {
        name: "Sika® Plastiment® BV",
        minDosage: 0.20,
        maxDosage: 0.60,
        defaultDosage: 0.35,
        density: 1.20,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 6.0 + (dosage - 0.2) * 24.0
    },
    "sikament_235_e": {
        name: "Sikament®-235 E",
        minDosage: 0.30,
        maxDosage: 1.40,
        defaultDosage: 0.70,
        density: 1.18,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 6.0 + (dosage - 0.3) * 12.73
    },
    "sikament_av_08": {
        name: "Sikament® AV-08",
        minDosage: 0.30,
        maxDosage: 1.40,
        defaultDosage: 0.40,
        density: 1.187,
        type: "plasticizer",
        dosageBasis: "cement",
        getReduction: (dosage) => 6.0 + (dosage - 0.3) * 20.0
    },
    "sikagrind_700_ar": {
        name: "SikaGrind®-700 AR (Cto.)",
        minDosage: 0.02,
        maxDosage: 0.06,
        defaultDosage: 0.04,
        density: 1.03,
        type: "grinding_aid",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    },
    "sikagrind_171": {
        name: "SikaGrind®-171 (Cto.)",
        minDosage: 0.10,
        maxDosage: 0.20,
        defaultDosage: 0.15,
        density: 1.18,
        type: "grinding_aid",
        dosageBasis: "cement",
        getReduction: (dosage) => 0
    }
};

const fallbackSpec = {
    name: "Aditivo Desconocido/Personalizado",
    minDosage: 0.0,
    maxDosage: 10.0,
    defaultDosage: 0.0,
    density: 1.0,
    type: "unknown",
    getReduction: () => 0.0
};

const CLASS_STRENGTHS = { 
    "H8": 8,
    "H15": 15, 
    "H20": 20, 
    "H21": 21, 
    "H25": 25, 
    "H30": 30, 
    "H35": 35, 
    "H38": 38, 
    "H40": 40, 
    "H45": 45,
    "H50": 50,
    "H60": 60,
    "H70": 70,
    "H80": 80,
    "H90": 90,
    "H100": 100,
    "H110": 110,
    "Personalizado": 0 
};

const CLASS_SEQUENCE = ["H15", "H20", "H25", "H30", "H35", "H40", "H45", "H50", "H60", "H70", "H80", "H90", "H100", "H110", "Personalizado"];
let currentClassIndex = 2; // H25 default
let currentCustomName = "M-Personalizada";
let savedMixes = [];
let currentMixIteration = 0;
let mixIterationHistory = [];

// Tabla 2.5 CIRSOC 200-24 / 201-25 (valores base armado; getActiveNormativeEnvelope resuelve simple/armado/pretensado)
const EXPOSURE_CONSTRAINTS = {
    "ninguna": { minClass: "H20", minFck: 20, minCement: 280, maxWC: 0.60, minAir: 1.0, additives: [] },
    "a2": { minClass: "H20", minFck: 20, minCement: 280, maxWC: 0.60, minAir: 1.0, additives: [{ typeKey: "sikacrete_plus", dosage: 0.65 }] },
    "a3": { minClass: "H25", minFck: 25, minCement: 280, maxWC: 0.50, minAir: 1.0, additives: [{ typeKey: "protex_plast_plus", dosage: 0.40 }] },
    "h1": { minClass: "H25", minFck: 25, minCement: 280, maxWC: 0.50, minAir: 1.0, additives: [{ typeKey: "protex_hidro", dosage: 2.00 }] },
    "cl1": { minClass: "H30", minFck: 30, minCement: 280, maxWC: 0.50, minAir: 1.0, additives: [{ typeKey: "protex_plast_plus", dosage: 0.45 }] },
    "cl2": { minClass: "H40", minFck: 40, minCement: 280, maxWC: 0.40, minAir: 1.0, additives: [{ typeKey: "sikafume_silice", dosage: 8.00 }, { typeKey: "protex_2011", dosage: 0.70 }] },
    "m1": { minClass: "H30", minFck: 30, minCement: 280, maxWC: 0.50, minAir: 1.0, additives: [{ typeKey: "protex_2011", dosage: 0.55 }] },
    "m2": { minClass: "H35", minFck: 35, minCement: 280, maxWC: 0.45, minAir: 1.0, additives: [{ typeKey: "sikafume_silice", dosage: 8.00 }, { typeKey: "protex_2011", dosage: 0.60 }] },
    "m3": { minClass: "H40", minFck: 40, minCement: 280, maxWC: 0.40, minAir: 1.0, additives: [{ typeKey: "sikafume_silice", dosage: 10.00 }, { typeKey: "protex_2011", dosage: 0.70 }] },
    "c1": { minClass: "H30", minFck: 30, minCement: 280, maxWC: 0.45, minAir: 5.0, additives: [{ typeKey: "protex_3", dosage: 0.10 }] },
    "c2": { minClass: "H35", minFck: 35, minCement: 280, maxWC: 0.40, minAir: 6.0, additives: [{ typeKey: "protex_3", dosage: 0.10 }] },
    "q1": { minClass: "H30", minFck: 30, minCement: 280, maxWC: 0.50, minAir: 1.0, additives: [{ typeKey: "protex_plast_plus", dosage: 0.40 }] },
    "q2": { minClass: "H35", minFck: 35, minCement: 280, maxWC: 0.45, minAir: 1.0, additives: [{ typeKey: "protex_2011", dosage: 0.60 }] },
    "q3": { minClass: "H40", minFck: 40, minCement: 380, maxWC: 0.40, minAir: 1.0, additives: [{ typeKey: "sikafume_silice", dosage: 8.00 }, { typeKey: "protex_2011", dosage: 0.70 }] },
    "q4": { minClass: "H40", minFck: 40, minCement: 380, maxWC: 0.40, minAir: 1.0, additives: [{ typeKey: "sikafume_silice", dosage: 10.00 }, { typeKey: "protex_2011", dosage: 0.75 }] }
};

const CODE_21_EXPOSURE_CONSTRAINTS = {
    "X0": { minFck: 25, maxWC: 0.65, minCement: 250, minAir: 0.0, additives: [] },
    "XC1": { minFck: 25, maxWC: 0.60, minCement: 275, minAir: 0.0, additives: [] },
    "XC2": { minFck: 25, maxWC: 0.60, minCement: 275, minAir: 0.0, additives: [] },
    "XC3": { minFck: 30, maxWC: 0.55, minCement: 300, minAir: 0.0, additives: [] },
    "XC4": { minFck: 30, maxWC: 0.55, minCement: 300, minAir: 0.0, additives: [] },
    "XD1": { minFck: 30, maxWC: 0.55, minCement: 300, minAir: 0.0, additives: [{ typeKey: "protex_plast_plus", dosage: 0.40 }] },
    "XD2": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 0.0, additives: [{ typeKey: "protex_2011", dosage: 0.55 }] },
    "XD3": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 0.0, additives: [{ typeKey: "protex_2011", dosage: 0.60 }] },
    "XS1": { minFck: 30, maxWC: 0.50, minCement: 300, minAir: 0.0, additives: [{ typeKey: "protex_2011", dosage: 0.55 }] },
    "XS2": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 0.0, additives: [{ typeKey: "sikafume_silice", dosage: 6.00 }, { typeKey: "protex_2011", dosage: 0.60 }] },
    "XS3": { minFck: 35, maxWC: 0.45, minCement: 350, minAir: 0.0, additives: [{ typeKey: "sikafume_silice", dosage: 8.00 }, { typeKey: "protex_2011", dosage: 0.70 }] },
    "XF1": { minFck: 30, maxWC: 0.55, minCement: 300, minAir: 0.0, additives: [] },
    "XF2": { minFck: 30, maxWC: 0.55, minCement: 300, minAir: 4.5, additives: [{ typeKey: "protex_3", dosage: 0.10 }] },
    "XF3": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 0.0, additives: [{ typeKey: "protex_plast_plus", dosage: 0.45 }] },
    "XF4": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 4.5, additives: [{ typeKey: "protex_3", dosage: 0.10 }] },
    "XA1": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 0.0, additives: [{ typeKey: "protex_plast_plus", dosage: 0.45 }] },
    "XA2": { minFck: 30, maxWC: 0.50, minCement: 350, minAir: 0.0, additives: [{ typeKey: "protex_2011", dosage: 0.60 }] },
    "XA3": { minFck: 35, maxWC: 0.45, minCement: 350, minAir: 0.0, additives: [{ typeKey: "sikafume_silice", dosage: 8.00 }, { typeKey: "protex_2011", dosage: 0.70 }] },
    "XM1": { minFck: 30, maxWC: 0.55, minCement: 300, minAir: 0.0, additives: [] },
    "XM2": { minFck: 30, maxWC: 0.50, minCement: 325, minAir: 0.0, additives: [{ typeKey: "protex_2011", dosage: 0.55 }] },
    "XM3": { minFck: 35, maxWC: 0.45, minCement: 350, minAir: 0.0, additives: [{ typeKey: "sikafume_silice", dosage: 8.00 }, { typeKey: "protex_2011", dosage: 0.70 }] }
};

function getActiveNorma() {
    const val = document.getElementById("selectNorma")?.value;
    return val === "CODE_21_UNE" ? "CODE_21_UNE" : "CIRSOC_201";
}

function normalizeLegacyCirsocExposureSelectVal(rawVal) {
    if (window.HormigonCirsoc200_24?.mapLegacyExposureSelectValue) {
        return window.HormigonCirsoc200_24.mapLegacyExposureSelectValue(rawVal);
    }
    const clean = String(rawVal || "").trim().toLowerCase();
    if (!clean || clean === "a1") return "ninguna";
    if (clean === "cl") return "cl1";
    if (clean === "h1") return "a3";
    return EXPOSURE_CONSTRAINTS[clean] ? clean : "ninguna";
}

function getActiveExposureClasses() {
    const norma = getActiveNorma();
    if (norma === "CODE_21_UNE") {
        const checked = Array.from(document.querySelectorAll(".code21-exp-chk:checked"))
            .map(chk => String(chk.value || "").trim().toUpperCase())
            .filter(tok => Boolean(CODE_21_EXPOSURE_CONSTRAINTS[tok]));
        return checked.length > 0 ? checked : ["X0"];
    }
    const rawVal = normalizeLegacyCirsocExposureSelectVal(document.getElementById("selectExposureClass")?.value || "ninguna");
    const upper = rawVal === "ninguna" ? "A1" : String(rawVal).trim().toUpperCase();
    return [upper || "A1"];
}

function getActiveNormativeEnvelope() {
    const norma = getActiveNorma();
    const clases = getActiveExposureClasses();
    if (norma === "CODE_21_UNE") {
        const entries = clases.map(c => CODE_21_EXPOSURE_CONSTRAINTS[c] || CODE_21_EXPOSURE_CONSTRAINTS["X0"]);
        const maxWC = Math.min(...entries.map(e => e.maxWC));
        const minCement = Math.max(...entries.map(e => e.minCement));
        const minFck = Math.max(...entries.map(e => e.minFck));
        const minAir = Math.max(...entries.map(e => e.minAir || 0));
        const additivesMap = new Map();
        entries.forEach(e => {
            (e.additives || []).forEach(a => {
                if (!additivesMap.has(a.typeKey)) additivesMap.set(a.typeKey, a);
            });
        });
        return {
            norma,
            clases,
            maxWC,
            minCement,
            maxCement: 500,
            minFck,
            minAir,
            additives: Array.from(additivesMap.values())
        };
    }

    const rawVal = normalizeLegacyCirsocExposureSelectVal(document.getElementById("selectExposureClass")?.value || "ninguna");
    const expCfg = EXPOSURE_CONSTRAINTS[rawVal] || EXPOSURE_CONSTRAINTS["ninguna"];
    const tipoHormigon = document.getElementById("selectCirsocConcreteType")?.value || "armado";
    const cirsocReq = window.HormigonCirsoc200_24?.getCirsocExposureRequirements
        ? window.HormigonCirsoc200_24.getCirsocExposureRequirements(clases[0], tipoHormigon)
        : null;

    return {
        norma,
        tipoHormigon,
        clases,
        maxWC: cirsocReq ? cirsocReq.maxWc : expCfg.maxWC,
        minCement: cirsocReq ? cirsocReq.minCementKgM3 : expCfg.minCement,
        maxCement: cirsocReq ? cirsocReq.maxCementicioTermicoKgM3 : 465,
        minFck: cirsocReq ? cirsocReq.minFc : expCfg.minFck,
        minAir: cirsocReq ? cirsocReq.minAirPct : expCfg.minAir,
        additives: expCfg.additives || []
    };
}

function updateCode21EnvelopeSummaryUI() {
    const lbl = document.getElementById("lblCode21EnvelopeSummary");
    if (!lbl) return;
    if (getActiveNorma() !== "CODE_21_UNE") return;
    const env = getActiveNormativeEnvelope();
    const airNote = env.minAir > 0 ? ` · aire ≥ ${env.minAir.toFixed(1)}%` : "";
    lbl.textContent = `Envolvente CódE-21: ${env.clases.join("+")} (a/c ≤ ${env.maxWC.toFixed(2)} · cto ≥ ${env.minCement} kg/m³ · f'ck ≥ ${env.minFck} MPa${airNote})`;
}

function setCode21ExposureClasses(clases) {
    const chks = Array.from(document.querySelectorAll(".code21-exp-chk"));
    if (chks.length === 0) return;
    const cleanSet = new Set(
        (Array.isArray(clases) ? clases : [])
            .map(c => String(c || "").trim().toUpperCase())
            .filter(c => Boolean(CODE_21_EXPOSURE_CONSTRAINTS[c]))
    );
    if (cleanSet.size === 0 || (cleanSet.has("X0") && cleanSet.size > 1)) {
        cleanSet.delete("X0");
    }
    if (cleanSet.size === 0) cleanSet.add("X0");
    chks.forEach(chk => {
        chk.checked = cleanSet.has(String(chk.value || "").trim().toUpperCase());
    });
    updateCode21EnvelopeSummaryUI();
}

function applyNormaUI(normaVal, { switchSieveSeries = true } = {}) {
    const norma = normaVal === "CODE_21_UNE" ? "CODE_21_UNE" : "CIRSOC_201";
    const selectNormaEl = document.getElementById("selectNorma");
    if (selectNormaEl && selectNormaEl.value !== norma) {
        selectNormaEl.value = norma;
    }

    const wrapCirsoc = document.getElementById("wrapExposureCirsoc");
    const wrapCode21 = document.getElementById("wrapExposureCode21");
    const wrapMerma = document.getElementById("wrapCompensarMermaFresco");
    if (window.HormigonNormUI && typeof window.HormigonNormUI.applyHormigonExposureLocks === "function") {
        window.HormigonNormUI.applyHormigonExposureLocks(norma);
    } else {
        if (wrapCirsoc) wrapCirsoc.style.display = (norma === "CIRSOC_201") ? "flex" : "none";
        if (wrapCode21) wrapCode21.style.display = (norma === "CODE_21_UNE") ? "flex" : "none";
        if (wrapMerma) wrapMerma.style.display = (norma === "CODE_21_UNE") ? "flex" : "none";
    }

    if (switchSieveSeries) {
        const selectSieveSeriesEl = document.getElementById("selectSieveSeries");
        const mixBadge = document.getElementById("lblMixSieveStandardBadge");
        if (selectSieveSeriesEl) {
            const cur = selectSieveSeriesEl.value || "ASTM";
            let nextStd = cur;
            if (norma === "CODE_21_UNE" && cur !== "UNE" && cur !== "ISO") {
                nextStd = "UNE";
            } else if (norma === "CIRSOC_201" && (cur === "UNE" || cur === "ISO")) {
                nextStd = "ASTM";
            }
            if (nextStd !== cur) {
                selectSieveSeriesEl.value = nextStd;
            }
            if (mixBadge) mixBadge.innerText = `Norma: ${getHormigonNormDisplayLabel()}`;
            if (typeof updateSieveSeriesAndSizes === "function") {
                updateSieveSeriesAndSizes();
            }
        }
    }

    updateCode21EnvelopeSummaryUI();
}

function getHormigonNormDisplayLabel(stdOverride = null) {
    const stdCode = stdOverride || window.HormigonProjectConfig?.getTabStandard?.("hormigon") || ((typeof getActiveNorma === "function" && getActiveNorma() === "CODE_21_UNE") ? "ES" : "AR");
    if (window.HormigonNormEngine?.getHormigonNormDisplayLabel) {
        return window.HormigonNormEngine.getHormigonNormDisplayLabel(stdCode);
    }
    if (stdCode === "ES") return "UNE-EN / CódE-21";
    if (stdCode === "US") return "ASTM / ACI 211.1";
    return "IRAM / CIRSOC 200-24 / 201-25";
}

function getAridosSieveDisplayLabel(stdOverride = null) {
    const stdCode = stdOverride || window.HormigonProjectConfig?.getTabStandard?.("aridos") || "AR";
    if (window.HormigonNormEngine?.getAridosSieveDisplayLabel) {
        return window.HormigonNormEngine.getAridosSieveDisplayLabel(stdCode);
    }
    if (stdCode === "ES") return "UNE-EN 933-2";
    if (stdCode === "US") return "ASTM C136";
    return "IRAM 1501 / ASTM";
}

function getHormigonChartTitle(designMethod, chartMode, stdOverride = null) {
    const normLabel = getHormigonNormDisplayLabel(stdOverride);
    if (chartMode === "larrard") {
        return `Compacidad de Empaquetamiento de Larrard (LPDM) — ${normLabel}`;
    }
    let methodLabel = "Bolomey";
    if (designMethod === "fuller") methodLabel = "Fuller";
    else if (designMethod === "delapena") methodLabel = "La peña";
    else if (designMethod === "aci") methodLabel = "ACI 211.1";
    else if (designMethod === "larrard") methodLabel = "Larrard";
    return `Curva Granulométrica (${methodLabel} vs. Real) — ${normLabel}`;
}

function getHormigonChartXAxisTitle(stdOverride = null) {
    return `Tamices Norma ${getHormigonNormDisplayLabel(stdOverride)} [Escala Inversa]`;
}

window.getHormigonChartXAxisTitle = getHormigonChartXAxisTitle;
window.refreshHormigonNormChartLabels = function refreshHormigonNormChartLabels(stdOverride = null) {
    const mixBadge = document.getElementById("lblMixSieveStandardBadge");
    if (mixBadge) mixBadge.textContent = `Norma: ${getHormigonNormDisplayLabel(stdOverride)}`;
    const chartTitleText = document.getElementById("chartTitleText");
    const designMethod = document.getElementById("selectDesignMethod")?.value || "bolomey";
    if (chartTitleText) {
        chartTitleText.textContent = getHormigonChartTitle(designMethod, currentChartMode, stdOverride);
    }
    if (chartInstance && chartInstance.options?.scales?.x?.title && currentChartMode !== "larrard") {
        chartInstance.options.scales.x.title.text = getHormigonChartXAxisTitle(stdOverride);
        chartInstance.update("none");
    }
};

window.getActiveNorma = getActiveNorma;
window.getActiveExposureClasses = getActiveExposureClasses;
window.applyNormaUI = applyNormaUI;



const ELEMENT_SETTINGS = {
    "fund_pilotes": {
        minClass: "H25",
        maxSieve: 19.0,
        additives: [
            { typeKey: "protex_bombeo", dosage: 0.50 }
        ]
    },
    "fund_directas": {
        minClass: "H25",
        maxSieve: 37.5,
        additives: [
            { typeKey: "protex_hidro", dosage: 2.00 }
        ]
    },
    "estructuras_elev": {
        minClass: "H21",
        maxSieve: 25.0,
        additives: [
            { typeKey: "sikacrete_plus", dosage: 0.65 }
        ]
    },
    "tabiques": {
        minClass: "H25",
        maxSieve: 19.0,
        additives: [
            { typeKey: "protex_2011", dosage: 0.60 }
        ]
    },
    "columnas_alta": {
        minClass: "H30",
        maxSieve: 19.0,
        additives: [
            { typeKey: "protex_2011", dosage: 0.70 },
            { typeKey: "sikafume_silice", dosage: 8.00 }
        ]
    },
    "pavimentos": {
        minClass: "H30",
        maxSieve: 37.5,
        additives: [
            { typeKey: "protex_3", dosage: 0.10 },
            { typeKey: "protex_19_s", dosage: 0.50 }
        ]
    },
    "pisos_ind": {
        minClass: "H25",
        maxSieve: 25.0,
        additives: [
            { typeKey: "protex_bombeo", dosage: 0.50 }
        ]
    },
    "proyectado": {
        minClass: "H25",
        maxSieve: 9.5,
        additives: [
            { typeKey: "protex_rapid_30sc", dosage: 1.50 }
        ]
    },
    "clima_frio": {
        minClass: "H25",
        maxSieve: 25.0,
        additives: [
            { typeKey: "protex_frio_10", dosage: 2.00 }
        ]
    },
    "clima_calido": {
        minClass: "H25",
        maxSieve: 25.0,
        additives: [
            { typeKey: "protex_retard", dosage: 0.35 }
        ]
    },
    "puentes": {
        minClass: "H35",
        maxSieve: 25.0,
        additives: [
            { typeKey: "sikafume_silice", dosage: 8.00 },
            { typeKey: "protex_2011", dosage: 0.75 }
        ]
    },
    "relleno": {
        minClass: "H8",
        maxSieve: 37.5,
        additives: []
    },
    "personalizado": {
        minClass: "H8",
        maxSieve: 37.5,
        additives: []
    }
};

let additives = [
    { id: "add_1", typeKey: "sikacrete_plast", name: "Sikacrete® (Plastificante)", dosage: 0.65, minDosage: 0.50, maxDosage: 1.20, density: 1.11, type: "plasticizer" },
    { id: "add_2", typeKey: "protex_hidro", name: "PROTEX Hidro (Líquido)", dosage: 2.00, minDosage: 1.00, maxDosage: 3.00, density: 1.00, type: "hidrofugo" }
];

// Universal loosening and wall effect functions for Larrard LPDM
function getRepresentativeDiameters() {
    const diams = [];
    const upperLimit = SIEVE_SIZES[0] === 75.0 ? 100.0 : (SIEVE_SIZES[0] === 50.0 ? 75.0 : 50.0);
    const sizes = [upperLimit, ...SIEVE_SIZES, 0.0];
    for (let i = 0; i < SIEVE_SIZES.length + 1; i++) {
        diams.push(Math.sqrt(sizes[i] * sizes[i+1]));
    }
    return diams;
}

// Bilinear Interpolation for Water Demand (Abaco 1)
function interpolateWaterDemand(mf, slump) {
    const mfs = ABACO1_GRID.mfValues;
    const slumps = ABACO1_GRID.slumpValues;
    
    // Clamp values to grid bounds
    const cleanMF = Math.max(mfs[0], Math.min(mfs[mfs.length - 1], mf));
    const cleanSlump = Math.max(slumps[0], Math.min(slumps[slumps.length - 1], slump));
    
    // Find surrounding indices
    let mfIdx = 0;
    for (let i = 0; i < mfs.length - 1; i++) {
        if (cleanMF >= mfs[i] && cleanMF <= mfs[i+1]) {
            mfIdx = i;
            break;
        }
    }
    
    let slumpIdx = 0;
    for (let i = 0; i < slumps.length - 1; i++) {
        if (cleanSlump >= slumps[i] && cleanSlump <= slumps[i+1]) {
            slumpIdx = i;
            break;
        }
    }
    
    // Grid corner values
    const q11 = ABACO1_GRID.data[mfIdx][slumpIdx];
    const q21 = ABACO1_GRID.data[mfIdx+1][slumpIdx];
    const q12 = ABACO1_GRID.data[mfIdx][slumpIdx+1];
    const q22 = ABACO1_GRID.data[mfIdx+1][slumpIdx+1];
    
    // Bilinear interpolation formula
    const x1 = mfs[mfIdx], x2 = mfs[mfIdx+1];
    const y1 = slumps[slumpIdx], y2 = slumps[slumpIdx+1];
    
    const r1 = ((x2 - cleanMF)/(x2 - x1)) * q11 + ((cleanMF - x1)/(x2 - x1)) * q21;
    const r2 = ((x2 - cleanMF)/(x2 - x1)) * q12 + ((cleanMF - x1)/(x2 - x1)) * q22;
    
    const finalWater = ((y2 - cleanSlump)/(y2 - y1)) * r1 + ((cleanSlump - y1)/(y2 - y1)) * r2;
    
    return finalWater;
}

// Invert bilinear grid to predict physical Slump based on water, combined FM and plasticizers
function predictSlumpFromWater(mf, waterM3, waterReduction, isCrushed = true) {
    let w_equiv = waterM3 / Math.max(0.50, waterReduction);
    if (isCrushed) {
        w_equiv = w_equiv / 1.07;
    }
    
    const mfs = ABACO1_GRID.mfValues;
    const slumps = ABACO1_GRID.slumpValues;
    
    const cleanMF = Math.max(mfs[0], Math.min(mfs[mfs.length - 1], mf));
    
    let mfIdx = 0;
    for (let i = 0; i < mfs.length - 1; i++) {
        if (cleanMF >= mfs[i] && cleanMF <= mfs[i+1]) {
            mfIdx = i;
            break;
        }
    }
    
    const x1 = mfs[mfIdx], x2 = mfs[mfIdx+1];
    const t = (cleanMF - x1) / (x2 - x1);
    
    const waterForSlumps = [];
    for (let j = 0; j < slumps.length; j++) {
        const w1 = ABACO1_GRID.data[mfIdx][j];
        const w2 = ABACO1_GRID.data[mfIdx+1][j];
        waterForSlumps.push((1 - t) * w1 + t * w2);
    }
    
    let baseSlump = 8.0;
    if (w_equiv <= waterForSlumps[0]) {
        const ratio = Math.max(0.1, w_equiv / waterForSlumps[0]);
        baseSlump = 2.0 * ratio;
    } else if (w_equiv >= waterForSlumps[waterForSlumps.length - 1]) {
        const diff = w_equiv - waterForSlumps[waterForSlumps.length - 1];
        baseSlump = 20.0 + Math.min(5.0, diff / 5);
    } else {
        for (let j = 0; j < waterForSlumps.length - 1; j++) {
            const w1 = waterForSlumps[j];
            const w2 = waterForSlumps[j+1];
            if (w_equiv >= w1 && w_equiv <= w2) {
                const y1 = slumps[j];
                const y2 = slumps[j+1];
                const factor = (w_equiv - w1) / (w2 - w1);
                baseSlump = y1 + factor * (y2 - y1);
                break;
            }
        }
    }
    
    // Chemical fluidizing boost is continuous with the water reduction capacity of the plasticizer/additive
    let slumpBoost = 0;
    if (waterReduction < 1.0) {
        const specPct = (1 - waterReduction) * 100;
        slumpBoost = specPct * 0.80; // Continuous slump boost (+8 cm per 10% water reduction capacity)
    }
    return Math.min(24.0, baseSlump + slumpBoost);
}

function saveActiveDraft() {
    try {
        const draft = {
            config: historyManager.config.getState(),
            additives: historyManager.additives.getState(),
            lab: historyManager.lab.getState(),
            norma: getActiveNorma(),
            clasesExposicionCode21: Array.from(document.querySelectorAll(".code21-exp-chk:checked")).map(c => c.value),
            compensarMermaFresco: Boolean(document.getElementById("chkCompensarMermaFresco")?.checked ?? false),
            structuralElement: document.getElementById("selectStructuralElement")?.value || "",
            exposureClass: document.getElementById("selectExposureClass")?.value || "",
            batchVolume: document.getElementById("inputBatchVolume")?.value || "80",
            slumpMeasured: document.getElementById("inputSlumpMeasured")?.value || "",
            inputQualityStrength7d: document.getElementById("inputQualityStrength7d")?.value || "",
            inputQualityStrength28d: document.getElementById("inputQualityStrength28d")?.value || "",
            pilotBatchVolumeL: document.getElementById("inputPilotBatchVolumeL")?.value || "80",
            sieveStandard: document.getElementById("selectSieveSeries")?.value || "ASTM",
            selectedMixLots: (typeof aridosLotsStore !== "undefined" && aridosLotsStore.selectedMixLots)
                ? { ...aridosLotsStore.selectedMixLots }
                : { arena: "", gravilla: "", grava: "", grava2: "" },
            currentMixIteration: currentMixIteration,
            mixIterationHistory: mixIterationHistory,
            isManualCementOverride: isManualCementOverride
        };
        localStorage.setItem("hormigonmix_active_draft", JSON.stringify(draft));
    } catch (e) {
        console.error("Error saving active draft", e);
    }
}

function loadActiveDraft() {
    try {
        const stored = localStorage.getItem("hormigonmix_active_draft");
        if (!stored) return false;
        const draft = JSON.parse(stored);
        
        // Data Migration: Sanitise legacy specific gravity densities to bulk densities in active draft
        if (draft.lab && parseFloat(draft.lab.densCement) < 100) {
            draft.lab.densCement = "1400";
            draft.lab.coefCement = "0.47";
            draft.lab.densSand = "1650";
            draft.lab.coefSand = "0.63";
            draft.lab.densGravilla = "1600";
            draft.lab.coefGravilla = "0.51";
            draft.lab.densGrava = "1600";
            draft.lab.coefGrava = "0.51";
            if (draft.lab.densGrava2) {
                draft.lab.densGrava2 = "1600";
                draft.lab.coefGrava2 = "0.51";
            }
            localStorage.setItem("hormigonmix_active_draft", JSON.stringify(draft));
        }
        
        if (draft.config) historyManager.config.restoreState(draft.config);
        if (draft.additives) historyManager.additives.restoreState(draft.additives);
        if (draft.lab) historyManager.lab.restoreState(draft.lab);
        
        if (draft.norma && document.getElementById("selectNorma")) {
            applyNormaUI(draft.norma, { switchSieveSeries: false });
        }
        if (Array.isArray(draft.clasesExposicionCode21)) {
            setCode21ExposureClasses(draft.clasesExposicionCode21);
        }
        if (draft.compensarMermaFresco !== undefined && document.getElementById("chkCompensarMermaFresco")) {
            document.getElementById("chkCompensarMermaFresco").checked = Boolean(draft.compensarMermaFresco);
        }
        if (draft.structuralElement && document.getElementById("selectStructuralElement")) {
            document.getElementById("selectStructuralElement").value = draft.structuralElement;
        }
        if (draft.exposureClass && document.getElementById("selectExposureClass")) {
            document.getElementById("selectExposureClass").value = normalizeLegacyCirsocExposureSelectVal(draft.exposureClass);
        }
        if (draft.tipoHormigon && document.getElementById("selectCirsocConcreteType")) {
            document.getElementById("selectCirsocConcreteType").value = draft.tipoHormigon;
        }
        if (draft.batchVolume) {
            syncVolumeFields(parseFloat(draft.batchVolume));
        }
        const draftSlump = draft.slumpMeasured || draft.calcSlumpMeasured;
        if (draftSlump && document.getElementById("inputSlumpMeasured")) {
            document.getElementById("inputSlumpMeasured").value = draftSlump;
        }
        if (draft.inputQualityStrength7d && document.getElementById("inputQualityStrength7d")) {
            document.getElementById("inputQualityStrength7d").value = draft.inputQualityStrength7d;
        }
        if (draft.inputQualityStrength28d && document.getElementById("inputQualityStrength28d")) {
            document.getElementById("inputQualityStrength28d").value = draft.inputQualityStrength28d;
        }
        if (draft.pilotBatchVolumeL && document.getElementById("inputPilotBatchVolumeL")) {
            document.getElementById("inputPilotBatchVolumeL").value = draft.pilotBatchVolumeL;
        }
        if (draft.sieveStandard && typeof syncSieveStandardUI === "function") {
            syncSieveStandardUI(draft.sieveStandard);
        }
        if (draft.selectedMixLots && typeof aridosLotsStore !== "undefined") {
            aridosLotsStore.selectedMixLots = {
                arena: draft.selectedMixLots.arena || "",
                gravilla: draft.selectedMixLots.gravilla || "",
                grava: draft.selectedMixLots.grava || "",
                grava2: draft.selectedMixLots.grava2 || ""
            };
            if (typeof saveAridosLotsStore === "function") saveAridosLotsStore();
            if (typeof populateMixLotDropdowns === "function") populateMixLotDropdowns();
            if (typeof applySelectedMixLotsToCalculator === "function") applySelectedMixLotsToCalculator(false);
        }
        currentMixIteration = draft.currentMixIteration || 0;
        mixIterationHistory = Array.isArray(draft.mixIterationHistory) ? draft.mixIterationHistory : [];
        isManualCementOverride = Boolean(draft.isManualCementOverride);
        if (typeof renderIterationHistoryTable === "function") {
            renderIterationHistoryTable();
        }
        
        calculateAndUpdate();
        return true;
    } catch (e) {
        console.error("Error loading active draft", e);
        return false;
    }
}


// Initialise Application
document.addEventListener("DOMContentLoaded", () => {
    // Sincronizar ubicación unificada de obra y modo inicial (Pastón de Prueba / Laboratorio)
    if (typeof window.initProduccionModeAndLocation === "function") {
        window.initProduccionModeAndLocation();
    }
    // El mapa Leaflet de Tab 4 se inicializa bajo demanda al entrar a Producción (ver switchTab)

    // Setup Profile Role Selectors (inside authModal)
    const selectUserProfileRole = document.getElementById("selectUserProfileRole");
    const selectUnifiedRole = document.getElementById("selectUnifiedRole");
    const btnApplyLocalProfile = document.getElementById("btnApplyLocalProfile");
    const btnSaveModalProfile = document.getElementById("btnSaveModalProfile");

    const savedRole = localStorage.getItem("hormigonia_user_role_guest") || "completo";
    if (selectUserProfileRole) selectUserProfileRole.value = savedRole;
    if (selectUnifiedRole) selectUnifiedRole.value = savedRole;
    setTimeout(() => applyUserProfileFilter(savedRole), 0);

    if (btnApplyLocalProfile && selectUnifiedRole) {
        btnApplyLocalProfile.addEventListener("click", () => {
            const role = selectUnifiedRole.value;
            localStorage.setItem("hormigonia_user_role_guest", role);
            if (selectUserProfileRole) selectUserProfileRole.value = role;
            applyUserProfileFilter(role);
            if (authModal) {
                authModal.open = false;
                authModal.classList.remove("open");
            }
            showToast("Perfil de uso local aplicado.", "success");
        });
    }

    if (btnSaveModalProfile && selectUserProfileRole) {
        btnSaveModalProfile.addEventListener("click", () => {
            const role = selectUserProfileRole.value;
            const targetKey = activeUser ? "hormigonia_user_role_" + activeUser : "hormigonia_user_role_guest";
            localStorage.setItem(targetKey, role);
            if (selectUnifiedRole) selectUnifiedRole.value = role;
            applyUserProfileFilter(role);
            
            // If logged in, save it to Supabase metadata if available
            if (currentUserSession && window.supabase) {
                window.supabase.auth.updateUser({
                    data: { role: role }
                }).then(({ error }) => {
                    if (error) console.error("Error al actualizar rol en base de datos:", error.message);
                });
            }
            
            if (authModal) {
                authModal.open = false;
                authModal.classList.remove("open");
            }
            showToast("Perfil profesional actualizado.", "success");
        });
    }

    // Intercept inputBatchVolume value setting to sync custom UI
    const inputBatchVolume = document.getElementById("inputBatchVolume");
    if (inputBatchVolume) {
        const originalValueProp = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
        Object.defineProperty(inputBatchVolume, "value", {
            get: function() {
                return originalValueProp.get.call(this);
            },
            set: function(val) {
                const liters = parseFloat(val) || 80;
                let exists = false;
                for (let i = 0; i < this.options.length; i++) {
                    if (parseFloat(this.options[i].value) === liters) {
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    const opt = document.createElement("option");
                    opt.value = val.toString();
                    opt.text = liters >= 1000 ? `${(liters / 1000).toFixed(1)} m³` : `${liters} L`;
                    this.add(opt);
                }
                
                originalValueProp.set.call(this, val);
                const inputVal = document.getElementById("inputBatchVolumeValue");
                const selectUnit = document.getElementById("selectBatchVolumeUnit");
                if (inputVal && selectUnit) {
                    if (liters >= 500) {
                        inputVal.value = (liters / 1000).toString();
                        selectUnit.value = "m3";
                    } else {
                        inputVal.value = liters.toString();
                        selectUnit.value = "L";
                    }
                    
                    // Sync active class on badges
                    document.querySelectorAll(".btn-vol-badge").forEach(btn => {
                        const bVal = parseFloat(btn.dataset.value);
                        const bUnit = btn.dataset.unit;
                        const bLiters = bUnit === "m3" ? bVal * 1000 : bVal;
                        if (Math.abs(bLiters - liters) < 0.01) {
                            btn.classList.add("active");
                        } else {
                            btn.classList.remove("active");
                        }
                    });
                }
            }
        });
    }

    initLoginSystem();
    // Set default forecast date and time silently to a clean future slot (now + 1h, rounded to 15 min)
    const dateInput = document.getElementById("inputForecastDate");
    const timeInput = document.getElementById("inputForecastTime");
    if (dateInput) {
        normalizeForecastDateTimeSilent();

        const onForecastFieldChange = (ev) => {
            if (!ev?.isTrusted || !isProduccionTabActive() || window.HormigonWorkspace?.isRestoring?.()) {
                return;
            }
            // Solo prepara Fecha y Hora; la validación bloqueante y la consulta climática se disparan
            // únicamente cuando el usuario confirma explícitamente la colada o consulta el clima.
            if (typeof showProduccionWeatherPendingHint === "function") {
                showProduccionWeatherPendingHint("Fecha y hora actualizadas. Pulsá «Confirmar Fecha/Hora y Consultar Clima» para actualizar el pronóstico y el plan de curado.");
            }
        };

        // Keep date min updated on focus without firing warning toasts
        dateInput.addEventListener("focus", () => {
            dateInput.min = formatLocalDateYYYYMMDD(new Date());
        });

        dateInput.addEventListener("change", onForecastFieldChange);
        if (timeInput) {
            timeInput.addEventListener("change", onForecastFieldChange);
        }
    }

    setupEventListeners();
    setupCollapsibles();
    renderAdditivesList();
    updateCounterUI();
    updateSieveTableLabels();
    
    // Load mixes and run initial heavy calculation in next macrotask so DOMContentLoaded stays fast
    const hasSharedUrl = /[?&](?:compartir|mix|mixId|mix_id)=/.test(String(window.location?.search || ""));
    const runDeferredBootCalc = () => {
        loadSavedMixes();
        renderSavedMixesTable();
        try {
            loadCalibratedCementK();
            const hasDraft = loadActiveDraft();
            if (!hasDraft && typeof autoAdjustCustomParamsFromStrength === "function") {
                autoAdjustCustomParamsFromStrength();
            }
            calculateAndUpdate();
            updateActiveLotStatusBar();
        } catch (e) {
            console.error("Error al cargar borrador o calcular inicial:", e);
            calculateAndUpdate();
        } finally {
            isInitializingApp = false;
        }
        if (!hasSharedUrl) {
            importSharedMixFromUrl();
        }
    };
    if (hasSharedUrl) {
        loadSavedMixes();
        renderSavedMixesTable();
        loadCalibratedCementK();
        isInitializingApp = false;
        importSharedMixFromUrl();
    } else {
        setTimeout(runDeferredBootCalc, 0);
    }
    
    // Saved mixes & global action listeners
    document.getElementById("btnSaveCurrentMix")?.addEventListener("click", saveCurrentMix);
    document.getElementById("btnExportMixesJson")?.addEventListener("click", exportSavedMixesJSON);
    const btnImportMixesJson = document.getElementById("btnImportMixesJson");
    const inputImportMixesJson = document.getElementById("inputImportMixesJson");
    if (btnImportMixesJson && inputImportMixesJson) {
        btnImportMixesJson.addEventListener("click", () => {
            inputImportMixesJson.value = "";
            inputImportMixesJson.click();
        });
        inputImportMixesJson.addEventListener("change", (e) => {
            const file = e.target?.files?.[0];
            if (file) importSavedMixesJSON(file);
        });
    }
    window.addEventListener("hormigon:store-ready", () => {
        loadSavedMixes();
        if (window.HormigonHistoryStore && typeof window.HormigonHistoryStore.subscribeHormigonAuthChanges === "function") {
            window.HormigonHistoryStore.subscribeHormigonAuthChanges(() => loadSavedMixes());
        }
    });
    window.addEventListener("beforeprint", updatePrintCalcMemory);

    // Tab switching logic
    document.querySelectorAll(".nav-tab").forEach(tab => {
        tab.addEventListener("click", () => {
            const tabName = tab.getAttribute("data-tab");
            switchTab(tabName);
        });
    });

    // Initialize Laboratorio de Áridos lazily (or on background warmup)
    if (window.HormigonLazyInit?.registerTabInit) {
        window.HormigonLazyInit.registerTabInit("laboratorio-aridos", [initAridosLab]);
    } else {
        initAridosLab();
    }

    // Collapsible Accordion for Control de Calidad, Ajuste Reológico y Curado
    const btnToggleQCAccordion = document.getElementById("btnToggleQCAccordion");
    const qcAccordionBody = document.getElementById("qcAccordionBody");
    const qcAccordionArrow = document.getElementById("qcAccordionArrow");
    if (btnToggleQCAccordion && qcAccordionBody) {
        btnToggleQCAccordion.addEventListener("click", () => {
            if (qcAccordionBody.style.display === "none" || qcAccordionBody.style.display === "") {
                qcAccordionBody.style.display = "flex";
                if (qcAccordionArrow) qcAccordionArrow.innerText = "🔼";
                initOrUpdateMap();
            } else {
                qcAccordionBody.style.display = "none";
                if (qcAccordionArrow) qcAccordionArrow.innerText = "🔽";
            }
        });
    }

    // Initialize curing countdown from localStorage if active
    initCuringCountdown();

    // Hook static curing buttons
    const btnRequestNotify = document.getElementById("btnRequestNotify");
    if (btnRequestNotify) {
        btnRequestNotify.addEventListener("click", () => {
            const curingDays = lastWeatherData ? lastWeatherData.curingDays : 7;
            const waterFrequencyHours = lastWeatherData ? lastWeatherData.waterFrequencyHours : 8;
            if (!("Notification" in window)) {
                showToast("Este navegador no soporta notificaciones de escritorio.", "warning");
                return;
            }
            Notification.requestPermission().then(permission => {
                if (permission === "granted") {
                    new Notification("HormigónIA - Curado Activo", {
                        body: `Notificaciones activadas. Frecuencia de riego: cada ${waterFrequencyHours} horas durante ${curingDays} días.`,
                        icon: "/icon-192.png"
                    });
                    showToast("Notificaciones autorizadas. Recibirás recordatorios de riego en tu escritorio.");
                } else {
                    showToast("Has bloqueado las notificaciones. Habilítalas en la configuración de tu navegador.", "warning");
                }
            });
        });
    }

    const btnStartProduction = document.getElementById("btnStartProduction");
    if (btnStartProduction) {
        if (localStorage.getItem("curingStartTime")) {
            btnStartProduction.innerText = "🛑 Reiniciar Curado";
            btnStartProduction.classList.remove("btn-success");
            btnStartProduction.classList.add("btn-secondary");
            
            const startTime = parseInt(localStorage.getItem("curingStartTime"));
            const duration = parseInt(localStorage.getItem("curingDurationMs"));
            startCountdownLoop(startTime, duration);
        }
        btnStartProduction.addEventListener("click", handleStartProductionClick);
    }

    // (Cálculo inicial, borrador y mezclas se ejecutan en runDeferredBootCalc para evitar Long Task en DCL)

    // Auto-save draft on any input or change event on the page
    document.body.addEventListener("input", saveActiveDraft);
    document.body.addEventListener("change", saveActiveDraft);
    
    // Initialize Theme from localStorage
    const savedTheme = localStorage.getItem("hormigonmix_theme") || "dark";
    const themeToggleIcon = document.getElementById("themeToggleIcon");
    if (savedTheme === "light") {
        document.documentElement.classList.add("light-mode");
        if (themeToggleIcon) themeToggleIcon.innerText = "🌙";
    } else {
        document.documentElement.classList.remove("light-mode");
        if (themeToggleIcon) themeToggleIcon.innerText = "☀️";
    }

    // Initial tab visibility update based on restored user session
    updateTabVisibility();
    
    // (importSharedMixFromUrl se ejecuta en runDeferredBootCalc o inmediato si hay ?compartir=)
    
    // Setup Share Modal (close and copy only, triggers are inside saved mixes list)
    const shareModal = document.getElementById("shareModal");
    const btnCloseShareModal = document.getElementById("btnCloseShareModal");
    const inputShareLink = document.getElementById("inputShareLink");
    const btnCopyShareLink = document.getElementById("btnCopyShareLink");
    
    if (btnCloseShareModal) {
        btnCloseShareModal.addEventListener("click", () => {
            if (shareModal) {
                shareModal.open = false;
                shareModal.classList.remove("open");
            }
        });
    }
    
    if (btnCopyShareLink && inputShareLink) {
        btnCopyShareLink.addEventListener("click", () => {
            inputShareLink.select();
            inputShareLink.setSelectionRange(0, 99999);
            navigator.clipboard.writeText(inputShareLink.value)
                .then(() => {
                    showToast("Enlace de mezcla copiado al portapapeles.", "success");
                })
                .catch(() => {
                    document.execCommand("copy");
                    showToast("Enlace de mezcla copiado.", "success");
                });
        });
    }
});

function switchTab(tabName) {
    const resolvedTab =
        window.HormigonProjectConfig?.normalizeLegacyTabId?.(tabName) || tabName;
    const tab = document.querySelector(`.nav-tab[data-tab="${resolvedTab}"]`);
    if (!tab || tab.classList.contains("disabled")) return;
    tabName = resolvedTab;

    const isReady = Boolean(
        !window.HormigonLazyInit?.isTabInitialized ||
        window.HormigonLazyInit.isTabInitialized(tabName)
    );
    if (isReady && window.HormigonLazyInit?.ensureTabInitialized) {
        window.HormigonLazyInit.ensureTabInitialized(tabName);
    }
    
    document.querySelectorAll(".nav-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    
    document.querySelectorAll(".tab-content").forEach(content => {
        content.classList.remove("active");
    });
    
    const activeContent = document.getElementById(`tab-${tabName}`);
    if (activeContent) {
        activeContent.classList.add("active");
        window.HormigonUxA11y?.flushPendingUxInit?.(activeContent);
    }

    const triggerTabRedraw = () => {
        if (tabName === "laboratorio-hormigon") {
            calculateAndUpdate();
        } else if (tabName === "laboratorio-aridos") {
            if (typeof renderLabActiveSieves === "function") renderLabActiveSieves();
            if (typeof renderAggregateLotsTable === "function") renderAggregateLotsTable();
        } else if (tabName === "geotecnia") {
            if (typeof initGeotecniaModule === "function") initGeotecniaModule();
        } else if (tabName === "proyecto-obra") {
            setTimeout(() => {
                if (typeof window.HormigonLazyInit?.ensureLeafletLoaded === "function") {
                    window.HormigonLazyInit.ensureLeafletLoaded();
                }
            }, 60);
        } else if (tabName === "produccion") {
            if (typeof normalizeForecastDateTimeSilent === "function") {
                normalizeForecastDateTimeSilent();
            }
            if (typeof window.syncFreshConcreteFromActiveMix === "function") {
                window.syncFreshConcreteFromActiveMix(true);
            }
            if (typeof window.renderFreshConcreteHistory === "function") {
                window.renderFreshConcreteHistory();
            }
        }
    };

    if (
        window.HormigonLazyInit?.ensureTabLoadedAsync &&
        !window.HormigonLazyInit.isTabInitialized?.(tabName)
    ) {
        window.HormigonLazyInit.ensureTabLoadedAsync(tabName).then((ok) => {
            if (!ok) return;
            if (activeContent) {
                window.HormigonUxA11y?.flushPendingUxInit?.(activeContent);
            }
            triggerTabRedraw();
        });
    } else {
        triggerTabRedraw();
    }
    
    // Redraw chart / sync legacy (si el chunk ya está disponible se actualiza inmediato)
    // Invalidate map size or initialize map if entering Producción tab to fix Leaflet layout
    if (tabName === "produccion") {
        setTimeout(() => {
            const curingSec = document.getElementById("prodSectionSiteCuring");
            const isCuringVisible = !curingSec || curingSec.style.display !== "none";
            if (!isCuringVisible) return;
            if (typeof curingMapInstance !== 'undefined' && curingMapInstance) {
                curingMapInstance.invalidateSize();
            } else if (typeof initOrUpdateMap === 'function') {
                initOrUpdateMap();
            }
        }, 150);
    }

    window.dispatchEvent(new CustomEvent("hormigonia:tab-changed", { detail: { tab: tabName } }));
}
window.switchTab = switchTab;

window.addEventListener("hormigonia:tab-recovered", (ev) => {
    const recoveredTab = ev?.detail?.tab || "";
    const activeNav = document.querySelector(".nav-tab.active");
    if (!recoveredTab || activeNav?.getAttribute("data-tab") !== recoveredTab) return;
    const activeContent = document.getElementById(`tab-${recoveredTab}`);
    if (activeContent) {
        window.HormigonUxA11y?.flushPendingUxInit?.(activeContent);
    }
    if (recoveredTab === "laboratorio-hormigon") {
        calculateAndUpdate();
    } else if (recoveredTab === "laboratorio-aridos") {
        if (typeof renderLabActiveSieves === "function") renderLabActiveSieves();
        if (typeof renderAggregateLotsTable === "function") renderAggregateLotsTable();
    } else if (recoveredTab === "geotecnia") {
        if (typeof initGeotecniaModule === "function") initGeotecniaModule();
    } else if (recoveredTab === "produccion") {
        if (typeof window.syncFreshConcreteFromActiveMix === "function") {
            window.syncFreshConcreteFromActiveMix(true);
        }
        if (typeof window.renderFreshConcreteHistory === "function") {
            window.renderFreshConcreteHistory();
        }
    }
});

function applyUserProfileFilter(role) {
    const tabButtons = document.querySelectorAll(".nav-tab");
    
    const roleVisibilities = {
        "completo": ["proyecto-obra", "geotecnia", "laboratorio-aridos", "laboratorio-hormigon", "produccion", "optimizacion-ia"],
        "proveedor-materiales": ["proyecto-obra", "geotecnia", "laboratorio-aridos", "laboratorio-hormigon", "optimizacion-ia"],
        "proveedor-servicios": ["proyecto-obra", "geotecnia", "laboratorio-hormigon", "produccion", "optimizacion-ia"],
        "operador": ["produccion"]
    };
    
    const allowedTabs = roleVisibilities[role] || roleVisibilities["completo"];
    
    // Hide/show the advanced QC panel (GPS coordinates, map, slump tests, rheology) for the operator (albañil) role
    const qcPanel = document.getElementById("qualityControlPanelUnified");
    if (qcPanel) {
        if (role === "operador") {
            qcPanel.style.display = "none";
        } else {
            qcPanel.style.display = "block";
        }
    }
    
    // Hide/show the additives configuration panel depending on the role (only show for completo/servicios)
    const additivesPanel = document.getElementById("additivesPanel");
    if (additivesPanel) {
        if (role === "completo" || role === "proveedor-servicios") {
            additivesPanel.style.display = "block";
        } else {
            additivesPanel.style.display = "none";
        }
    }
    
    let activeTabStillVisible = false;
    let firstVisibleTab = null;
    
    tabButtons.forEach(btn => {
        const tabName = btn.getAttribute("data-tab");
        
        if (tabName === "admin-soporte") {
            const isAdmin = (typeof currentUserSession !== 'undefined' && currentUserSession && currentUserSession.user?.email === 'admin@hormigonia.com');
            if (isAdmin) {
                btn.style.display = "inline-block";
                if (!firstVisibleTab) firstVisibleTab = tabName;
            } else {
                btn.style.display = "none";
            }
            return;
        }
        
        if (allowedTabs.includes(tabName)) {
            btn.style.display = "inline-block";
            if (!firstVisibleTab) firstVisibleTab = tabName;
            if (btn.classList.contains("active")) {
                activeTabStillVisible = true;
            }
        } else {
            btn.style.display = "none";
            btn.classList.remove("active");
        }
    });
    
    if (!activeTabStillVisible && firstVisibleTab) {
        switchTab(firstVisibleTab);
    }
}

function normaToProjectStdCode(normaVal) {
    if (normaVal === "CODE_21_UNE" || normaVal === "ES") return "ES";
    if (normaVal === "ACI_318" || normaVal === "US") return "US";
    return "AR";
}

function normalizeSharedNorma(normaVal) {
    const raw = String(normaVal || "").trim().toUpperCase();
    if (raw === "CODE_21_UNE" || raw === "ES") return "CODE_21_UNE";
    if (raw === "ACI_318" || raw === "US") return "ACI_318";
    return "CIRSOC_201";
}

function packState(state, name) {
    const cfg = state?.config || {};
    const lab = state?.lab || {};
    const ads = Array.isArray(state?.additives) ? state.additives : [];
    const batchLiters = state?.batchVolume ?? state?.batchVolL;
    const packed = {
        _v: 2, // version indicator (retrocompatible con enlaces _v: 2 anteriores)
        n: name || "", // Saved mix name
        c: { // config
            m: cfg.designMethod,
            c: cfg.customCement,
            w: cfg.customWC,
            a: cfg.customBolomeyA,
            ms: cfg.maxSieveSize,
            ap: cfg.airPercentage,
            s: cfg.manualStrength,
            cc: cfg.cementCategory
        },
        ad: ads.map(a => ({
            id: a.id,
            tk: a.typeKey,
            n: a.name,
            d: a.dosage,
            mn: a.minDosage,
            mx: a.maxDosage,
            dn: a.density,
            t: a.type
        })),
        l: { // lab
            n: lab.numAggregates,
            ss: lab.sandSieves,
            gvs: lab.gravillaSieves,
            gvs1: lab.gravaSieves,
            gvs2: lab.grava2Sieves,
            dc: lab.densCement,
            cc: lab.coefCement,
            ds: lab.densSand,
            cs: lab.coefSand,
            ms: lab.moistSand,
            as: lab.absSand,
            dg: lab.densGravilla,
            cg: lab.coefGravilla,
            mg: lab.moistGravilla,
            ag: lab.absGravilla,
            d1: lab.densGrava,
            c1: lab.coefGrava,
            m1: lab.moistGrava,
            a1: lab.absGrava,
            d2: lab.densGrava2,
            c2: lab.coefGrava2,
            m2: lab.moistGrava2,
            a2: lab.absGrava2
        }
    };
    if (state?.norma) packed.nm = normalizeSharedNorma(state.norma);
    if (state?.exposureClass !== undefined && state?.exposureClass !== null && state?.exposureClass !== "") {
        packed.ex = String(state.exposureClass);
    }
    if (Array.isArray(state?.clasesExposicionCode21) && state.clasesExposicionCode21.length > 0) {
        packed.ce = state.clasesExposicionCode21.map(x => String(x || "").trim().toUpperCase()).filter(Boolean);
    }
    if (batchLiters !== undefined && batchLiters !== null && String(batchLiters).trim() !== "") {
        packed.bv = String(batchLiters);
    }
    if (state?.batchVolumeUnit === "m3" || state?.batchVolumeUnit === "L") {
        packed.bu = state.batchVolumeUnit;
    }
    if (state?.structuralElement) packed.se = String(state.structuralElement);
    if (state?.tipoHormigon) packed.th = String(state.tipoHormigon);
    if (state?.sieveStandard) packed.ss = String(state.sieveStandard);
    if (state?.compensarMermaFresco !== undefined) packed.cm = Boolean(state.compensarMermaFresco);
    return packed;
}

function unpackState(packed) {
    if (packed && packed._v === 2) {
        const c = packed.c || {};
        const l = packed.l || {};
        const ad = Array.isArray(packed.ad) ? packed.ad : [];
        const unpacked = {
            name: packed.n || "",
            config: {
                designMethod: c.m,
                customCement: c.c,
                customWC: c.w,
                customBolomeyA: c.a,
                maxSieveSize: c.ms,
                airPercentage: c.ap,
                manualStrength: c.s,
                cementCategory: c.cc
            },
            additives: ad.map(a => ({
                id: a.id,
                typeKey: a.tk,
                name: a.n,
                dosage: a.d,
                minDosage: a.mn,
                maxDosage: a.mx,
                density: a.dn,
                type: a.t
            })),
            lab: {
                numAggregates: l.n,
                sandSieves: l.ss,
                gravillaSieves: l.gvs,
                gravaSieves: l.gvs1,
                grava2Sieves: l.gvs2,
                densCement: l.dc,
                coefCement: l.cc,
                densSand: l.ds,
                coefSand: l.cs,
                moistSand: l.ms,
                absSand: l.as,
                densGravilla: l.dg,
                coefGravilla: l.cg,
                moistGravilla: l.mg,
                absGravilla: l.ag,
                densGrava: l.d1,
                coefGrava: l.c1,
                moistGrava: l.m1,
                absGrava: l.a1,
                densGrava2: l.d2,
                coefGrava2: l.c2,
                moistGrava2: l.m2,
                absGrava2: l.a2
            }
        };
        if (packed.nm) unpacked.norma = normalizeSharedNorma(packed.nm);
        if (packed.ex !== undefined && packed.ex !== null && packed.ex !== "") {
            unpacked.exposureClass = String(packed.ex);
        }
        if (Array.isArray(packed.ce)) {
            unpacked.clasesExposicionCode21 = packed.ce.map(x => String(x || "").trim().toUpperCase()).filter(Boolean);
        }
        if (packed.bv !== undefined && packed.bv !== null && String(packed.bv).trim() !== "") {
            unpacked.batchVolume = String(packed.bv);
            unpacked.batchVolL = String(packed.bv);
        }
        if (packed.bu === "m3" || packed.bu === "L") {
            unpacked.batchVolumeUnit = packed.bu;
        }
        if (packed.se) unpacked.structuralElement = String(packed.se);
        if (packed.th) unpacked.tipoHormigon = String(packed.th);
        if (packed.ss) unpacked.sieveStandard = String(packed.ss);
        if (packed.cm !== undefined) unpacked.compensarMermaFresco = Boolean(packed.cm);
        if (c.s !== undefined && c.s !== null && String(c.s).trim() !== "") {
            unpacked.concreteClass = `H${parseInt(c.s, 10) || 21}`;
        }
        return unpacked;
    }
    return packed; // Fallback for old version
}

function buildCurrentMixStateForShare() {
    const activeNorma = typeof getActiveNorma === "function"
        ? normalizeSharedNorma(getActiveNorma())
        : normalizeSharedNorma(document.getElementById("selectNorma")?.value || "CIRSOC_201");
    const code21Checked = Array.from(document.querySelectorAll(".code21-exp-chk:checked"))
        .map(chk => String(chk.value || "").trim().toUpperCase())
        .filter(Boolean);
    const batchVolRaw = document.getElementById("inputBatchVolume")?.value || "80";
    const batchVolUnit = document.getElementById("selectBatchVolumeUnit")?.value === "m3" ? "m3" : "L";
    const strengthVal = document.getElementById("inputTargetStrength")?.value || "21";
    const configSnap = (typeof historyManager !== "undefined" && historyManager?.config?.getState)
        ? historyManager.config.getState()
        : {
            designMethod: document.getElementById("selectDesignMethod")?.value || "bolomey",
            customCement: document.getElementById("inputCustomCement")?.value || "",
            customWC: document.getElementById("inputCustomWC")?.value || "",
            customBolomeyA: document.getElementById("inputCustomBolomeyA")?.value || "",
            maxSieveSize: document.getElementById("inputMaxSieveSize")?.value || "19",
            airPercentage: document.getElementById("inputAirPercentage")?.value || "2",
            manualStrength: String(strengthVal),
            cementCategory: document.getElementById("selectCementCategory")?.value || "CPC40"
        };
    const labSnap = (typeof historyManager !== "undefined" && historyManager?.lab?.getState)
        ? historyManager.lab.getState()
        : {};
    const addSnap = (typeof historyManager !== "undefined" && historyManager?.additives?.getState)
        ? historyManager.additives.getState()
        : (Array.isArray(additives) ? additives : []);

    return {
        norma: activeNorma,
        structuralElement: document.getElementById("selectStructuralElement")?.value || "plate",
        exposureClass: document.getElementById("selectExposureClass")?.value || "a1",
        clasesExposicionCode21: code21Checked.length > 0 ? code21Checked : undefined,
        tipoHormigon: document.getElementById("selectCirsocConcreteType")?.value || undefined,
        compensarMermaFresco: Boolean(document.getElementById("chkCompensarMermaFresco")?.checked),
        concreteClass: `H${parseInt(strengthVal, 10) || 21}`,
        batchVolume: String(batchVolRaw),
        batchVolL: String(batchVolRaw),
        batchVolumeUnit: batchVolUnit,
        sieveStandard: document.getElementById("selectSieveSeries")?.value || (activeNorma === "CODE_21_UNE" ? "UNE" : "ASTM"),
        config: {
            ...configSnap,
            manualStrength: String(configSnap?.manualStrength ?? strengthVal)
        },
        additives: Array.isArray(addSnap) ? addSnap : [],
        lab: labSnap || {}
    };
}

function buildCompactShareUrlFromState(state, mixName) {
    const packed = packState(state || buildCurrentMixStateForShare(), mixName || "Diseño HormigonIA");
    const jsonString = JSON.stringify(packed);
    const b64 = btoa(unescape(encodeURIComponent(jsonString)));
    return window.location.origin + window.location.pathname + "?compartir=" + encodeURIComponent(b64);
}


async function saveMixProgrammatically(name, importedState) {
    const concreteClass = `H${importedState?.config?.manualStrength || 21}`;
    const newMixRaw = {
        name: name,
        concreteClass: concreteClass,
        norma: importedState?.norma || "CIRSOC_201",
        config: importedState?.config || {},
        savedDate: Date.now(),
        state: {
            structuralElement: importedState?.structuralElement || "plate",
            exposureClass: importedState?.exposureClass || "a1",
            concreteClass: concreteClass,
            batchVolume: importedState?.batchVolume || "80",
            currentClassIndex: importedState?.currentClassIndex || 0,
            norma: importedState?.norma || "CIRSOC_201",
            sieveStandard: importedState?.sieveStandard || "ASTM",
            selectedMixLots: importedState?.selectedMixLots || { arena: "", gravilla: "", grava: "", grava2: "" },
            config: importedState?.config || {},
            additives: importedState?.additives || [],
            lab: importedState?.lab || {},
            currentMixIteration: importedState?.currentMixIteration || 0,
            mixIterationHistory: Array.isArray(importedState?.mixIterationHistory) ? importedState.mixIterationHistory : []
        },
        location: { lat: null, lon: null, displayName: "Importada por Enlace" },
        weather: null
    };

    try {
        const storeApi = window.HormigonHistoryStore;
        let persistedMix = storeApi?.normalizeHormigonMix ? storeApi.normalizeHormigonMix(newMixRaw) : newMixRaw;

        if (storeApi && typeof storeApi.saveMixToCloudAsync === "function" && lastKnownHormigonAuth) {
            const res = await storeApi.saveMixToCloudAsync(persistedMix);
            if (res && res.mix) persistedMix = res.mix;
        }

        const existingIdx = savedMixes.findIndex(m => m.name.toLowerCase() === name.toLowerCase());
        if (existingIdx !== -1) {
            savedMixes[existingIdx] = persistedMix;
        } else {
            savedMixes.unshift(persistedMix);
        }
        saveSavedMixesToLocalStorage();
        await loadSavedMixes();
    } catch (err) {
        console.error("Error al guardar la mezcla importada automáticamente:", err);
    }
}

async function importSharedMixFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const mixId = urlParams.get("mixId") || urlParams.get("mix_id");
    const sharePayload = urlParams.get("compartir") || urlParams.get("mix");
    
    if (!mixId && !sharePayload) return;
    
    // Wait for Supabase / HormigonHistoryStore to be ready (up to 3 seconds)
    if (mixId && (!window.supabase || (typeof window.getMixById !== "function" && !window.HormigonHistoryStore))) {
        let attempts = 0;
        await new Promise((resolve) => {
            const interval = setInterval(() => {
                attempts++;
                if ((window.supabase && (typeof window.getMixById === "function" || window.HormigonHistoryStore)) || attempts >= 60) {
                    clearInterval(interval);
                    resolve();
                }
            }, 50);
        });
    }
    
    try {
        let state = null;
        let importedName = "Mezcla Importada";
        
        if (mixId) {
            if (!window.supabase && !window.HormigonHistoryStore) {
                throw new Error("El sistema de base de datos de Supabase no está listo.");
            }
            
            showToast("Descargando mezcla compartida desde la nube...", "info");
            let loadedMix = null;
            if (window.HormigonHistoryStore && typeof window.HormigonHistoryStore.fetchMixByIdAsync === "function") {
                loadedMix = await window.HormigonHistoryStore.fetchMixByIdAsync(mixId);
            } else if (typeof window.getMixById === "function") {
                const dbMix = await window.getMixById(mixId);
                if (dbMix) {
                    let materials = dbMix.materials;
                    if (typeof materials === "string") {
                        try { materials = JSON.parse(materials); } catch (e) { materials = {}; }
                    }
                    materials = materials || {};
                    let additives = dbMix.additives;
                    if (typeof additives === "string") {
                        try { additives = JSON.parse(additives); } catch (e) { additives = []; }
                    }
                    additives = additives || [];
                    const mState = materials.state || {};
                    loadedMix = {
                        id: dbMix.id,
                        name: dbMix.name,
                        state: {
                            structuralElement: mState.structuralElement || "",
                            exposureClass: mState.exposureClass || dbMix.exposure_class || "",
                            concreteClass: mState.concreteClass || dbMix.concrete_class || "H21",
                            batchVolume: mState.batchVolume || dbMix.batch_volume || "80",
                            norma: mState.norma || materials.config?.norma || "CIRSOC_201",
                            sieveStandard: mState.sieveStandard || "ASTM",
                            selectedMixLots: mState.selectedMixLots || { arena: "", gravilla: "", grava: "", grava2: "" },
                            config: mState.config || materials.config || {},
                            additives: mState.additives || additives,
                            lab: mState.lab || materials.lab || {},
                            currentMixIteration: mState.currentMixIteration || 0,
                            mixIterationHistory: mState.mixIterationHistory || []
                        }
                    };
                }
            }

            if (!loadedMix) {
                throw new Error("La mezcla no existe o fue eliminada por su creador.");
            }
            
            importedName = loadedMix.name || "Mezcla Importada";
            state = loadedMix.state || {};
            activeSharedMixId = loadedMix.cloud_id || loadedMix.id || mixId;
        } else if (sharePayload) {
            const jsonString = decodeURIComponent(escape(atob(sharePayload)));
            let unpacked = JSON.parse(jsonString);
            
            if (unpacked._v === 2 || unpacked.c) {
                if (unpacked.n) {
                    importedName = unpacked.n;
                }
                unpacked = unpackState(unpacked);
            }
            state = unpacked;
            activeSharedMixId = "";
        }
        
        if (!state) return;
        
        // Data Migration: Sanitise legacy specific gravity densities to bulk densities in shared state
        if (state.lab && parseNumInput(state.lab.densCement, 1400) < 100) {
            state.lab.densCement = "1400";
            state.lab.coefCement = "0.47";
            state.lab.densSand = "1650";
            state.lab.coefSand = "0.63";
            state.lab.densGravilla = "1600";
            state.lab.coefGravilla = "0.51";
            state.lab.densGrava = "1600";
            state.lab.coefGrava = "0.51";
            if (state.lab.densGrava2) {
                state.lab.densGrava2 = "1600";
                state.lab.coefGrava2 = "0.51";
            }
        }
        
        activeSharedMixName = importedName;
        window.__hormigoniaSharedMixImported = true;

        // Suprimir overlay de bienvenida y llevar foco directo a 3. Laboratorio de Hormigón
        const welcomeOverlay = document.getElementById("welcomeOverlay");
        if (welcomeOverlay) welcomeOverlay.classList.remove("open");
        if (typeof switchTab === "function") switchTab("laboratorio-hormigon");

        // Restore everything using restoreFullState
        restoreFullState(state);
        
        // Clear history to prevent undo/redo issues with imported mix
        historyManager.config.undo = [];
        historyManager.config.redo = [];
        historyManager.additives.undo = [];
        historyManager.additives.redo = [];
        historyManager.lab.undo = [];
        historyManager.lab.redo = [];
        
        // Auto-save the imported mix to the receiver's saved mixes list!
        await saveMixProgrammatically(importedName, state);
        
        showToast(`¡Mezcla "${importedName}" importada y guardada con éxito!`, "success");
        
        // Clean URL query parameter
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
    } catch (err) {
        console.error("Error al importar la mezcla compartida:", err);
        showToast("No se pudo cargar la mezcla compartida: " + err.message, "error");
    }
}

// Event Listeners Setup
function setupEventListeners() {
    // Theme Toggle Handler
    const btnThemeToggle = document.getElementById("btnThemeToggle");
    const themeToggleIcon = document.getElementById("themeToggleIcon");
    if (btnThemeToggle) {
        btnThemeToggle.addEventListener("click", () => {
            const isLight = document.documentElement.classList.toggle("light-mode");
            localStorage.setItem("hormigonmix_theme", isLight ? "light" : "dark");
            if (themeToggleIcon) {
                themeToggleIcon.innerText = isLight ? "🌙" : "☀️";
            }
            if (typeof calculateAndUpdate === "function") {
                calculateAndUpdate();
            }
        });
    }

    // Support Modal Control
    const btnSupportModal = document.getElementById("btnSupportModal");
    const supportModal = document.getElementById("supportModal");
    const btnCloseSupportModal = document.getElementById("btnCloseSupportModal");
    const supportForm = document.getElementById("supportForm");
    const supportSuccessScreen = document.getElementById("supportSuccessScreen");
    const supportIdContainer = document.getElementById("supportIdContainer");
    const btnSupportSuccessClose = document.getElementById("btnSupportSuccessClose");
    
    if (btnSupportModal && supportModal) {
        btnSupportModal.addEventListener("click", () => {
            supportModal.classList.add("open");
            const inputSupportEmail = document.getElementById("inputSupportEmail");
            if (inputSupportEmail && typeof activeUser !== "undefined" && activeUser) {
                inputSupportEmail.value = activeUser;
            }
            if (supportForm) supportForm.style.display = "block";
            if (supportSuccessScreen) supportSuccessScreen.style.display = "none";
        });
    }
    
    if (btnCloseSupportModal && supportModal) {
        btnCloseSupportModal.addEventListener("click", () => {
            supportModal.classList.remove("open");
        });
    }
    
    if (btnSupportSuccessClose && supportModal) {
        btnSupportSuccessClose.addEventListener("click", () => {
            supportModal.classList.remove("open");
        });
    }
    
    if (supportForm) {
        supportForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const supportEmail = document.getElementById("inputSupportEmail")?.value || "";
            const supportSubject = document.getElementById("inputSupportSubject")?.value || "";
            const supportMessage = document.getElementById("inputSupportMessage")?.value || "";
            
            // Calculate consecutive ticket ID starting from SUP-0125-0001
            let nextNum = 1;
            try {
                const existingTickets = JSON.parse(localStorage.getItem("hormigonmix_support_tickets") || "[]");
                let maxNum = 0;
                const regex = /^SUP-0125-(\d{4})$/;
                existingTickets.forEach(ticket => {
                    const match = ticket.id?.match(regex);
                    if (match) {
                        const num = parseInt(match[1], 10);
                        if (num > maxNum) {
                            maxNum = num;
                        }
                    }
                });
                nextNum = maxNum + 1;
            } catch (err) {
                console.error("Error reading existing tickets for ID generation:", err);
            }
            const formattedNum = String(nextNum).padStart(4, '0');
            const supportId = `SUP-0125-${formattedNum}`;
            
            try {
                const existingTickets = JSON.parse(localStorage.getItem("hormigonmix_support_tickets") || "[]");
                existingTickets.push({
                    id: supportId,
                    email: supportEmail,
                    subject: supportSubject,
                    message: supportMessage,
                    date: Date.now(),
                    status: "Abierto"
                });
                localStorage.setItem("hormigonmix_support_tickets", JSON.stringify(existingTickets));
            } catch (err) {
                console.error("Error saving support ticket to local storage:", err);
            }
            
            // Post ticket details to Python backend API to log ticket
            fetch('/api/support', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: supportEmail,
                    subject: supportSubject,
                    message: supportMessage,
                    ticket_id: supportId
                })
            })
            .then(res => {
                if (!res.ok) {
                    console.warn("Server could not send support email notification.");
                }
            })
            .catch(err => {
                console.error("Network error sending ticket to server:", err);
            });
            
            if (supportIdContainer) supportIdContainer.innerText = supportId;
            supportForm.style.display = "none";
            if (supportSuccessScreen) supportSuccessScreen.style.display = "block";
        });
    }

    // --- ADMIN SUPPORT PANEL SYSTEM ---
    let adminTicketsList = [];
    let activeAdminTicketId = null;

    const loadAdminTicketsList = () => {
        const listContainer = document.getElementById("adminTicketsListContainer");
        if (listContainer) {
            listContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 0.85rem; padding: 20px 0;">Cargando tickets...</div>';
        }
        
        fetch('/api/support/list')
            .then(res => {
                if (!res.ok) throw new Error("Error cargando tickets de soporte");
                return res.json();
            })
            .then(data => {
                // Sort by date descending (newest first)
                adminTicketsList = data.sort((a, b) => (b.date || 0) - (a.date || 0));
                renderAdminTickets();
                
                // If a ticket is currently active, re-select it to update details
                if (activeAdminTicketId) {
                    const activeTicket = adminTicketsList.find(t => t.ticket_id === activeAdminTicketId);
                    if (activeTicket) {
                        renderAdminTicketDetail(activeTicket);
                    } else {
                        resetAdminTicketDetail();
                    }
                } else {
                    resetAdminTicketDetail();
                }
            })
            .catch(err => {
                console.error("Error loading tickets:", err);
                if (listContainer) {
                    listContainer.innerHTML = `<div style="text-align: center; color: var(--error); font-size: 0.85rem; padding: 20px 0;">❌ Error al conectar con el servidor: ${err.message}</div>`;
                }
            });
    };

    const renderAdminTickets = () => {
        const listContainer = document.getElementById("adminTicketsListContainer");
        if (!listContainer) return;
        
        const searchQuery = document.getElementById("inputSearchAdminTickets")?.value.toLowerCase().trim() || "";
        const statusFilter = document.getElementById("selectFilterAdminTicketsStatus")?.value || "todos";
        
        // Filter tickets
        const filtered = adminTicketsList.filter(t => {
            const matchesSearch = 
                (t.ticket_id || "").toLowerCase().includes(searchQuery) ||
                (t.email || "").toLowerCase().includes(searchQuery) ||
                (t.subject || "").toLowerCase().includes(searchQuery) ||
                (t.message || "").toLowerCase().includes(searchQuery);
                
            const matchesStatus = statusFilter === "todos" || t.status === statusFilter;
            
            return matchesSearch && matchesStatus;
        });
        
        if (filtered.length === 0) {
            listContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 0.85rem; padding: 20px 0;">No se encontraron tickets.</div>';
            return;
        }
        
        listContainer.innerHTML = "";
        filtered.forEach(t => {
            const ticketDiv = document.createElement("div");
            ticketDiv.style.padding = "12px";
            ticketDiv.style.borderRadius = "8px";
            ticketDiv.style.border = "1px solid var(--border-color)";
            ticketDiv.style.cursor = "pointer";
            ticketDiv.style.transition = "all 0.2s ease";
            ticketDiv.style.backgroundColor = t.ticket_id === activeAdminTicketId ? "rgba(16, 185, 129, 0.08)" : "rgba(255, 255, 255, 0.01)";
            if (t.ticket_id === activeAdminTicketId) {
                ticketDiv.style.borderColor = "var(--accent)";
            }
            
            ticketDiv.addEventListener("mouseenter", () => {
                if (t.ticket_id !== activeAdminTicketId) {
                    ticketDiv.style.backgroundColor = "rgba(255,255,255,0.03)";
                }
            });
            ticketDiv.addEventListener("mouseleave", () => {
                if (t.ticket_id !== activeAdminTicketId) {
                    ticketDiv.style.backgroundColor = "rgba(255,255,255,0.01)";
                }
            });
            
            ticketDiv.addEventListener("click", () => {
                activeAdminTicketId = t.ticket_id;
                renderAdminTickets(); // Redraw list to update active highlight
                renderAdminTicketDetail(t);
            });
            
            const dateStr = t.date ? new Date(t.date).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : "S/D";
            
            // Determine status badge class
            let badgeClass = "badge-muted";
            if (t.status === "Abierto") badgeClass = "badge-warning";
            else if (t.status === "En Proceso") badgeClass = "badge-info";
            else if (t.status === "Resuelto") badgeClass = "badge-success";
            
            ticketDiv.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
                    <strong style="font-size: 0.8rem; color: var(--accent); font-family: monospace;">${t.ticket_id || 'S/D'}</strong>
                    <span class="badge-container ${badgeClass}" style="margin: 0; padding: 2px 8px; font-size: 0.7rem; border-radius: 4px; font-weight: bold;">${t.status || 'Abierto'}</span>
                </div>
                <div style="font-weight: 600; font-size: 0.82rem; color: var(--text-main); margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${t.subject || 'Sin Asunto'}</div>
                <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: var(--text-muted);">
                    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px;">${t.email || 'Anónimo'}</span>
                    <span>${dateStr}</span>
                </div>
            `;
            
            listContainer.appendChild(ticketDiv);
        });
    };

    const resetAdminTicketDetail = () => {
        const detailContainer = document.getElementById("adminTicketDetailContainer");
        if (detailContainer) {
            detailContainer.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); font-size: 0.85rem; padding: 40px 0; margin: auto;">
                    Selecciona un ticket de la lista para ver su información y gestionar su estado.
                </div>
            `;
        }
    };

    const renderAdminTicketDetail = (ticket) => {
        const detailContainer = document.getElementById("adminTicketDetailContainer");
        if (!detailContainer) return;
        
        const dateStr = ticket.date ? new Date(ticket.date).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' }) : "S/D";
        
        // Options for status select
        const statuses = ["Abierto", "En Proceso", "Resuelto", "Cerrado"];
        const optionsHtml = statuses.map(s => `
            <option value="${s}" ${ticket.status === s ? 'selected' : ''}>${s}</option>
        `).join("");

        detailContainer.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 15px; height: 100%;">
                <div style="border-bottom: 1px solid var(--border-color); padding-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
                    <div>
                        <span style="font-size: 0.75rem; color: var(--text-muted); font-family: monospace;">TICKET ID</span>
                        <h3 style="font-family: monospace; font-size: 1.2rem; color: var(--accent); font-weight: bold; margin: 2px 0 0 0;">${ticket.ticket_id}</h3>
                    </div>
                    <div style="text-align: right;">
                        <span style="font-size: 0.75rem; color: var(--text-muted);">FECHA DE RECEPCIÓN</span>
                        <div style="font-size: 0.82rem; color: var(--text-main); font-weight: 500; margin-top: 2px;">${dateStr}</div>
                    </div>
                </div>
                
                <div style="display: grid; grid-template-columns: 1fr; gap: 12px; background: rgba(255,255,255,0.01); border: 1px solid var(--border-color); padding: 12px; border-radius: 8px;">
                    <div>
                        <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: bold;">REMITENTE:</span>
                        <div style="font-size: 0.88rem; color: var(--text-main); font-weight: 600; word-break: break-all; margin-top: 2px;">${ticket.email}</div>
                    </div>
                    <div>
                        <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: bold;">ASUNTO:</span>
                        <div style="font-size: 0.88rem; color: var(--text-main); font-weight: 600; margin-top: 2px;">${ticket.subject || 'Sin Asunto'}</div>
                    </div>
                </div>

                <div style="flex: 1; min-height: 150px; display: flex; flex-direction: column;">
                    <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: bold; margin-bottom: 6px;">MENSAJE:</span>
                    <div style="flex: 1; background: rgba(0,0,0,0.2); border: 1px solid var(--border-color); padding: 15px; border-radius: 8px; font-size: 0.88rem; color: var(--text-main); line-height: 1.5; white-space: pre-wrap; overflow-y: auto;">${ticket.message}</div>
                </div>

                <div style="border-top: 1px solid var(--border-color); padding-top: 15px; display: flex; align-items: flex-end; justify-content: space-between; gap: 15px; flex-wrap: wrap;">
                    <div class="form-group" style="margin: 0; flex: 1; min-width: 150px;">
                        <label for="selectAdminTicketStatusUpdate" style="font-weight: bold; font-size: 0.75rem;">GESTIONAR ESTADO:</label>
                        <select id="selectAdminTicketStatusUpdate" class="form-select" style="margin-top: 5px; height: 36px; padding: 4px 8px; font-size: 0.85rem;">
                            ${optionsHtml}
                        </select>
                    </div>
                    <button type="button" id="btnSaveAdminTicketStatus" class="btn btn-primary" style="height: 36px; font-weight: bold; padding: 0 20px; display: flex; align-items: center; gap: 6px; cursor: pointer;">
                        <span>💾</span> Guardar Estado
                    </button>
                </div>
            </div>
        `;
        
        // Bind click on Save Status
        const btnSave = document.getElementById("btnSaveAdminTicketStatus");
        const selectStatus = document.getElementById("selectAdminTicketStatusUpdate");
        
        if (btnSave && selectStatus) {
            btnSave.addEventListener("click", () => {
                const newStatus = selectStatus.value;
                btnSave.disabled = true;
                btnSave.innerText = "Guardando...";
                
                fetch('/api/support/update_status', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ticket_id: ticket.ticket_id,
                        status: newStatus
                    })
                })
                .then(res => {
                    if (!res.ok) throw new Error("Error del servidor al actualizar estado");
                    return res.json();
                })
                .then(data => {
                    showToast("Estado actualizado correctamente", "success");
                    loadAdminTicketsList(); // Reload lists
                })
                .catch(err => {
                    console.error("Error updating ticket status:", err);
                    showToast("Error al guardar estado: " + err.message, "error");
                    btnSave.disabled = false;
                    btnSave.innerHTML = "<span>💾</span> Guardar Estado";
                });
            });
        }
    };

    // Bind Admin tab search and filter listeners
    const searchInput = document.getElementById("inputSearchAdminTickets");
    if (searchInput) {
        searchInput.addEventListener("input", renderAdminTickets);
    }
    
    const filterSelect = document.getElementById("selectFilterAdminTicketsStatus");
    if (filterSelect) {
        filterSelect.addEventListener("change", renderAdminTickets);
    }
    
    const btnRefresh = document.getElementById("btnRefreshAdminTickets");
    if (btnRefresh) {
        btnRefresh.addEventListener("click", () => {
            loadAdminTicketsList();
            showToast("Lista de tickets actualizada", "info");
        });
    }

    const tabNavAdminSoporte = document.getElementById("tabNavAdminSoporte");
    if (tabNavAdminSoporte) {
        tabNavAdminSoporte.addEventListener("click", () => {
            loadAdminTicketsList();
        });
    }

    // Target Strength Input
    const inputTargetStrength = document.getElementById("inputTargetStrength");
    if (inputTargetStrength) {
        inputTargetStrength.addEventListener("input", (e) => {
            if (!window.__suppressAutoCarbonHook) window.__activeParetoScmContext = null;
            const val = parseOptionalNum(e.target.value);
            if (val === null) return;
            window.HormigonNormUI?.updateStrengthDesignationUI?.(window.HormigonProjectConfig?.getTabStandard?.("hormigon") || "AR");
            autoAdjustCustomParamsFromStrength();
            calculateAndUpdate();
        });
        
        inputTargetStrength.addEventListener("change", (e) => {
            let val = parseOptionalNum(e.target.value);
            if (val === null) return;
            
            const minStrength = getMinConcreteClassStrength();
            if (val < minStrength) {
                e.target.value = minStrength;
            } else if (val > 60) {
                e.target.value = 60;
            }
            window.HormigonNormUI?.updateStrengthDesignationUI?.(window.HormigonProjectConfig?.getTabStandard?.("hormigon") || "AR");
            autoAdjustCustomParamsFromStrength();
            calculateAndUpdate();
        });
    }

    // Combined Project Constraints Solver (Element & Exposure — CIRSOC 201 o CódE-21/UNE)
    const applyProjectConstraints = () => {
        const elementVal = document.getElementById("selectStructuralElement")?.value || "";
        const env = getActiveNormativeEnvelope();
        if (!elementVal && env.norma === "CIRSOC_201" && !document.getElementById("selectExposureClass")?.value) return;
        
        const elemSettings = ELEMENT_SETTINGS[elementVal];
        const minStrength = getMinConcreteClassStrength();
        updateConcreteClassDropdown(minStrength);
        
        // Repopulate additives (union of element and active normative exposure recommendations)
        additives = [];
        const recommendedAdditives = [];
        if (elemSettings) {
            elemSettings.additives.forEach(item => recommendedAdditives.push(item));
        }
        (env.additives || []).forEach(item => {
            if (!recommendedAdditives.some(ra => ra.typeKey === item.typeKey)) {
                recommendedAdditives.push(item);
            }
        });
        
        recommendedAdditives.forEach((item, idx) => {
            const spec = PREDEFINED_ADDITIVES[item.typeKey];
            if (spec) {
                additives.push({
                    id: `add_${Date.now()}_${idx}`,
                    typeKey: item.typeKey,
                    name: spec.name,
                    dosage: item.dosage,
                    minDosage: spec.minDosage,
                    maxDosage: spec.maxDosage,
                    density: spec.density,
                    type: spec.type,
                    dosageBasis: spec.dosageBasis || "cement"
                });
            }
        });
        
        const airInput = document.getElementById("inputAirPercentage");
        if (airInput && env.minAir > 0) {
            if (parseNumInput(airInput.value, 1.5) < env.minAir) {
                airInput.value = env.minAir;
            }
        }
        
        renderAdditivesList();
        checkSikaFumeVisibility();
        
        const classDropdown = document.getElementById("inputTargetStrength");
        if (classDropdown && classDropdown.value !== "Personalizado") {
            autoAdjustCustomParamsFromStrength();
        }
        updateCode21EnvelopeSummaryUI();
        window.HormigonNormUI?.updateStrengthDesignationUI?.(window.HormigonProjectConfig?.getTabStandard?.("hormigon") || "AR");
        calculateAndUpdate();
    };

    document.getElementById("selectStructuralElement")?.addEventListener("change", () => {
        applyProjectConstraints();
        
        const elementVal = document.getElementById("selectStructuralElement")?.value;
        if (elementVal && "Notification" in window && Notification.permission === "default") {
            Notification.requestPermission().then(permission => {
                console.log("Permiso de notificación:", permission);
                if (permission === "granted") {
                    new Notification("HormigónIA", {
                        body: "Notificaciones activadas para alertas de curado y clima.",
                        icon: "/icon-192.png"
                    });
                }
            });
        }
    });
    document.getElementById("selectExposureClass")?.addEventListener("change", () => {
        if (getActiveNorma() !== "CIRSOC_201") {
            applyNormaUI("CIRSOC_201", { switchSieveSeries: true });
        }
        applyProjectConstraints();
    });
    document.getElementById("selectCirsocConcreteType")?.addEventListener("change", () => {
        applyProjectConstraints();
    });
    document.getElementById("selectNorma")?.addEventListener("change", (e) => {
        applyNormaUI(e.target.value, { switchSieveSeries: true });
        applyProjectConstraints();
    });
    document.getElementById("chkCompensarMermaFresco")?.addEventListener("change", () => {
        calculateAndUpdate();
    });
    document.querySelectorAll(".code21-exp-chk").forEach(chk => {
        chk.addEventListener("change", (e) => {
            const val = String(e.target.value || "").toUpperCase();
            const allChks = Array.from(document.querySelectorAll(".code21-exp-chk"));
            if (val === "X0" && e.target.checked) {
                allChks.forEach(c => { if (c.value !== "X0") c.checked = false; });
            } else if (val !== "X0" && e.target.checked) {
                const x0Chk = allChks.find(c => c.value === "X0");
                if (x0Chk) x0Chk.checked = false;
            }
            if (!allChks.some(c => c.checked)) {
                const x0Chk = allChks.find(c => c.value === "X0");
                if (x0Chk) x0Chk.checked = true;
            }
            updateCode21EnvelopeSummaryUI();
            applyProjectConstraints();
        });
    });
    document.getElementById("selectDesignMethod")?.addEventListener("change", () => {
        const designMethod = document.getElementById("selectDesignMethod")?.value;
        if (designMethod === "larrard") {
            currentChartMode = 'larrard';
        } else {
            currentChartMode = 'sieves';
        }
        autoAdjustCustomParamsFromStrength();
        calculateAndUpdate();
    });

    // Cement category change
    document.getElementById("selectCementCategory")?.addEventListener("change", () => {
        if (!isManualCementOverride) autoAdjustCustomParamsFromStrength();
        calculateAndUpdate();
    });

    // Quick navigation & mode reset listeners
    document.getElementById("btnQuickUpdateMoisture")?.addEventListener("click", () => {
        switchTab("laboratorio-aridos");
        setTimeout(() => {
            document.getElementById("panelSandMoistureBulking")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
    });
    document.getElementById("btnGoEditAridosLab")?.addEventListener("click", () => {
        switchTab("laboratorio-aridos");
    });
    document.getElementById("btnGoEditSievesLab")?.addEventListener("click", () => {
        switchTab("laboratorio-aridos");
        setTimeout(() => {
            document.getElementById("panelLabActiveGranulometry")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
    });
    document.getElementById("btnGoToProduction")?.addEventListener("click", () => {
        switchTab("produccion");
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.getElementById("btnResetAutoMixMode")?.addEventListener("click", () => {
        isManualCementOverride = false;
        autoAdjustCustomParamsFromStrength();
        calculateAndUpdate();
        showToast("Modo Diseño Automático restaurado.", "info");
    });
    document.getElementById("btnMarkMoistureToday")?.addEventListener("click", () => {
        const agg = activeLabAggregate || "arena";
        saveAridosLabStateFromUI(agg);
        const std = document.getElementById("selectLabSieveStandard")?.value
            || document.getElementById("selectSieveSeries")?.value
            || "ASTM";
        const ev = evaluateAggregateLabResults(agg, aridosLabData[agg], (aridosLabData[agg] && aridosLabData[agg].sieves) || {}, std);
        if (ev.humidity === null) {
            showToast("Ingresá Masa Húmeda y Masa Seca válidas antes de registrar la humedad de hoy.", "warning");
            return;
        }
        const nowIso = new Date().toISOString();
        aridosLotMeta.lastMoistureUpdatedAt = nowIso;
        calculateAridosLab();
        saveAridosLotToLocalStorage();

        if (typeof editingLotCode !== "undefined" && editingLotCode) {
            const lot = findAggregateLotByCode(editingLotCode);
            if (lot) {
                if (window.AridosHistoryStore && typeof window.AridosHistoryStore.appendDailyMoistureEntry === "function") {
                    window.AridosHistoryStore.appendDailyMoistureEntry(lot, {
                        h_pct: ev.humidity,
                        h_eq: ev.equivMoist,
                        timestamp: nowIso
                    });
                } else {
                    if (!Array.isArray(lot.moistureHistory)) lot.moistureHistory = [];
                    lot.moistureHistory.push({
                        timestamp: nowIso,
                        h_pct: Number(ev.humidity.toFixed(2)),
                        h_eq: ev.equivMoist !== null ? Number(ev.equivMoist.toFixed(1)) : null
                    });
                    lot.moistureUpdatedAt = nowIso;
                    lot.updatedAt = nowIso;
                    if (lot.metrics) {
                        lot.metrics.humidityPct = Number(ev.humidity.toFixed(2));
                        if (ev.equivMoist !== null) lot.metrics.equivMoistLm3 = Number(ev.equivMoist.toFixed(1));
                    }
                }
                saveAridosLotsStore();
                renderDailyMoistureHistoryUI(lot);
                renderAggregateLotsTable();
                populateMixLotDropdowns();
                if (Object.values(aridosLotsStore.selectedMixLots).includes(lot.code)) {
                    applySelectedMixLotsToCalculator(true);
                }
                if (typeof syncSingleLotToCloud === "function") {
                    syncSingleLotToCloud(lot);
                }
            }
        }
        updateActiveLotStatusBar();
        showToast("Humedad del día agregada al historial y sincronizada.", "success");
    });



    // Volume Select Change
    const inputBatchVolume = document.getElementById("inputBatchVolume");
    if (inputBatchVolume) {
        inputBatchVolume.addEventListener("change", () => {
            calculateAndUpdate();
        });
    }

    // Custom volume controls sync (global syncLitersFromUI)
    const inputBatchVolumeValue = document.getElementById("inputBatchVolumeValue");
    const selectBatchVolumeUnit = document.getElementById("selectBatchVolumeUnit");
    
    if (inputBatchVolumeValue) {
        inputBatchVolumeValue.addEventListener("input", syncLitersFromUI);
        inputBatchVolumeValue.addEventListener("change", syncLitersFromUI);
    }
    if (selectBatchVolumeUnit) {
        selectBatchVolumeUnit.addEventListener("change", syncLitersFromUI);
    }
    
    document.querySelectorAll(".btn-vol-badge").forEach(btn => {
        btn.addEventListener("click", () => {
            if (inputBatchVolumeValue) inputBatchVolumeValue.value = btn.dataset.value;
            if (selectBatchVolumeUnit) selectBatchVolumeUnit.value = btn.dataset.unit;
            syncLitersFromUI();
        });
    });

    // Save draft on measured slump change in Producción
    const qcSlumpMeasured = document.getElementById("inputSlumpMeasured");
    if (qcSlumpMeasured) {
        qcSlumpMeasured.addEventListener("change", saveActiveDraft);
    }



    // GPS Weather Button click listener (split into Manual confirm+query and GPS coordinate update)
    const btnGetGpsWeatherManual = document.getElementById("btnGetGpsWeatherManual");
    if (btnGetGpsWeatherManual) {
        btnGetGpsWeatherManual.addEventListener("click", fetchLocalWeatherManual);
    }
    const btnGetGpsWeatherAuto = document.getElementById("btnGetGpsWeatherAuto");
    if (btnGetGpsWeatherAuto) {
        btnGetGpsWeatherAuto.addEventListener("click", fetchLocalWeatherAuto);
    }
    const inputGpsCoordsEl = document.getElementById("inputGpsCoords");
    if (inputGpsCoordsEl) {
        inputGpsCoordsEl.addEventListener("change", () => {
            const parsed = parseSiteCoordsPair(inputGpsCoordsEl.value);
            if (!parsed) return;
            syncSharedSiteLocationFromProduccion(parsed.lat, parsed.lon);
            detectAndApplyNormFromSite(parsed.lat, parsed.lon);
            const existingPlant = window.HormigonSiteLocation?.getPlantLocation?.();
            if (existingPlant) calcProdPlantRoute(existingPlant.lat, existingPlant.lon);
            if (curingMapInstance && curingMarkerInstance) {
                curingMarkerInstance.setLatLng([parsed.lat, parsed.lon]);
                curingMapInstance.setView([parsed.lat, parsed.lon]);
            }
            showProduccionWeatherPendingHint("Ubicación actualizada y sincronizada con Suelos. Confirmá la Fecha y Hora prevista de colada y pulsá «Confirmar Fecha/Hora y Consultar Clima».");
        });
    }
    // Custom parameters input changes update calculations
    const isIntermediateDecimal = (raw) => {
        const s = String(raw ?? "").trim();
        return s === "" || s.endsWith(",") || s.endsWith(".") || s === "-";
    };
    const onCustomCementChange = (e) => {
        if (e && e.type === "input" && isIntermediateDecimal(e.target?.value)) return;
        if (!window.__suppressAutoCarbonHook) window.__activeParetoScmContext = null;
        isManualCementOverride = true;
        lastStrengthGoverningReason = "";
        calculateAndUpdate();
    };
    const onCustomWCChange = (e) => {
        if (e && e.type === "input" && isIntermediateDecimal(e.target?.value)) return;
        if (!window.__suppressAutoCarbonHook) window.__activeParetoScmContext = null;
        isManualCementOverride = false;
        lastStrengthGoverningReason = "";
        calculateAndUpdate();
    };
    const onStrengthParamChange = () => {
        if (!window.__suppressAutoCarbonHook) window.__activeParetoScmContext = null;
        if (!isManualCementOverride) {
            autoAdjustCustomParamsFromStrength();
        }
        calculateAndUpdate();
    };
    const onSimpleParamChange = () => {
        calculateAndUpdate();
    };

    const elCustomCement = document.getElementById("inputCustomCement");
    if (elCustomCement) {
        elCustomCement.addEventListener("input", onCustomCementChange);
        elCustomCement.addEventListener("change", onCustomCementChange);
    }
    const elCustomWC = document.getElementById("inputCustomWC");
    if (elCustomWC) {
        elCustomWC.addEventListener("input", onCustomWCChange);
        elCustomWC.addEventListener("change", onCustomWCChange);
    }
    ["inputAirPercentage", "selectCementCategory"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("input", onStrengthParamChange);
            el.addEventListener("change", onStrengthParamChange);
        }
    });
    ["inputCustomBolomeyA", "inputSlumpTarget"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("input", onSimpleParamChange);
            el.addEventListener("change", onSimpleParamChange);
        }
    });

    // Bucket calibration inputs REMOVED

    // Material properties inputs
    ["densCement", "coefCement", "densSand", "coefSand", "moistSand", "absSand", 
     "densGravilla", "coefGravilla", "moistGravilla", "absGravilla", 
     "densGrava", "coefGrava", "moistGrava", "absGrava",
     "densGrava2", "coefGrava2", "moistGrava2", "absGrava2"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("input", calculateAndUpdate);
    });

    // Sieve inputs change
    document.querySelectorAll(".sand-sieve, .gravilla-sieve, .grava-sieve, .grava2-sieve").forEach(input => {
        input.addEventListener("input", calculateAndUpdate);
    });

    // Sieve series select change (hidden compat select + Lab badge/dropdown sync)
    const selectSieveSeries = document.getElementById("selectSieveSeries");
    if (selectSieveSeries) {
        selectSieveSeries.addEventListener("change", () => {
            syncSieveStandardUI(selectSieveSeries.value);
            calculateAndUpdate();
        });
    }

    // Tamaño Máx. D (mm) es de solo lectura y se actualiza automáticamente desde los tamices activos.

    // Additive buttons
    document.getElementById("btnExportPDF")?.addEventListener("click", () => {
        const triggerPrint = async (reportTitle) => {
            const safeTitle = String(reportTitle || currentCustomName || "Memoria_Calculo_HormigonIA");
            if (window.HormigonCarbonCard && (window.HormigonCarbonCard.isPending?.() || !window.HormigonCarbonCard.getLastEvaluation?.())) {
                try {
                    await window.HormigonCarbonCard.refresh({ immediate: true });
                } catch {
                    // Continuar con la impresión sin bloquear si falla el servidor
                }
            }
            window.__printingGeotechReport = false;
            document.body.classList.add("printing-active");
            document.body.classList.add("printing-dedicated-report");
            updatePrintCalcMemory(safeTitle);
            const printArea = document.getElementById("printCalcMemory");
            if (window.HormigonPrintManager?.waitImagesDecoded && printArea) {
                await window.HormigonPrintManager.waitImagesDecoded(printArea);
            }
            const originalTitle = document.title;
            document.title = safeTitle;
            window.print();
        setTimeout(() => {
                document.body.classList.remove("printing-active");
                document.body.classList.remove("printing-dedicated-report");
                document.title = originalTitle;
            }, 4000);
        };
        saveCurrentMix((savedName) => {
            triggerPrint(savedName);
        }, { allowAnonymousLocal: true });
    });
    window.addEventListener("afterprint", () => {
        document.body.classList.remove("printing-active");
        document.body.classList.remove("printing-dedicated-report");
    });
    
    const btnAddAdditive = document.getElementById("btnAddAdditive");
    if (btnAddAdditive) {
        btnAddAdditive.addEventListener("click", addAdditive);
    }
    
    // Rheology panel events
    const btnCalcularReologia = document.getElementById("btnCalcularReologia");
    if (btnCalcularReologia) {
        btnCalcularReologia.addEventListener("click", runRheologyAdjustment);
    }
    const btnValidarMezcla = document.getElementById("btnValidarMezcla");
    if (btnValidarMezcla) {
        btnValidarMezcla.addEventListener("click", validateAndRescaleFormula);
    }

    // Tab switching for unified control panel
    const tabBtnRheology = document.getElementById("tabBtnRheology");
    const tabBtnStrength = document.getElementById("tabBtnStrength");
    const tabContentRheology = document.getElementById("tabContentRheology");
    const tabContentStrength = document.getElementById("tabContentStrength");

    if (tabBtnRheology && tabBtnStrength) {
        tabBtnRheology.addEventListener("click", () => {
            tabBtnRheology.classList.add("active");
            tabBtnRheology.style.color = "var(--accent)";
            tabBtnRheology.style.borderBottomColor = "var(--accent)";
            
            tabBtnStrength.classList.remove("active");
            tabBtnStrength.style.color = "var(--text-muted)";
            tabBtnStrength.style.borderBottomColor = "transparent";
            
            tabContentRheology.style.display = "flex";
            tabContentStrength.style.display = "none";
        });
        
        tabBtnStrength.addEventListener("click", () => {
            tabBtnStrength.classList.add("active");
            tabBtnStrength.style.color = "var(--accent)";
            tabBtnStrength.style.borderBottomColor = "var(--accent)";
            
            tabBtnRheology.classList.remove("active");
            tabBtnRheology.style.color = "var(--text-muted)";
            tabBtnRheology.style.borderBottomColor = "transparent";
            
            tabContentRheology.style.display = "none";
            tabContentStrength.style.display = "flex";
        });
    }

    // Sub-Tabs de Pestaña 5 manejados por src/components/optimizacion/optimizacionPanel.js

    // Undo / Redo button listeners
    document.getElementById("btnUndoConfig")?.addEventListener("click", () => undoAction("config"));
    document.getElementById("btnRedoConfig")?.addEventListener("click", () => redoAction("config"));
    document.getElementById("btnUndoAdditives")?.addEventListener("click", () => undoAction("additives"));
    document.getElementById("btnRedoAdditives")?.addEventListener("click", () => redoAction("additives"));
    document.getElementById("btnUndoLab")?.addEventListener("click", () => undoAction("lab"));
    document.getElementById("btnRedoLab")?.addEventListener("click", () => redoAction("lab"));

    // Number of aggregates selector listener
    const selectNumAggregates = document.getElementById("selectNumAggregates");
    if (selectNumAggregates) {
        selectNumAggregates.addEventListener("change", () => {
            updateAggregatesSelectorUI();
            if (typeof applySelectedMixLotsToCalculator === "function") {
                applySelectedMixLotsToCalculator(false);
            }
            calculateAndUpdate();
        });
    }

    const btnReformulateMix = document.getElementById("btnReformulateMix");
    if (btnReformulateMix) {
        btnReformulateMix.addEventListener("click", reformulateMixForIdealPaston);
    }
}

function updateConcreteClassDropdown(minClassOrStrength) {
    const inputTarget = document.getElementById("inputTargetStrength");
    if (!inputTarget) return;
    
    const minStrength = typeof minClassOrStrength === "number"
        ? minClassOrStrength
        : (CLASS_STRENGTHS[minClassOrStrength] || 8);
    inputTarget.min = minStrength;
    
    const currentVal = parseNumInput(inputTarget.value, 21);
    if (currentVal < minStrength) {
        inputTarget.value = minStrength;
        autoAdjustCustomParamsFromStrength();
    }
}

function getMinConcreteClass() {
    const minFck = getMinConcreteClassStrength();
    const matched = CLASS_SEQUENCE.find(cls => cls !== "Personalizado" && (CLASS_STRENGTHS[cls] || 0) >= minFck);
    return matched || "H35";
}

function getMinConcreteClassStrength() {
    const elementVal = document.getElementById("selectStructuralElement")?.value || "";
    const elemSettings = ELEMENT_SETTINGS[elementVal];
    const elemMinFck = elemSettings ? (CLASS_STRENGTHS[elemSettings.minClass] || 8) : 8;
    const env = getActiveNormativeEnvelope();
    return Math.max(elemMinFck, env.minFck || 8);
}

function getStrengthValuesForClass(cClass) {
    const targetInput = document.getElementById("inputTargetStrength");
    const fce = targetInput ? parseNumInput(targetInput.value, 21) : 21;
    const S = 4.0;
    const fcm = fce + 1.65 * S;
    return { fce, fcm };
}

function updateCounterUI() {
    // No-op to prevent broken callers
}


// Collapsible panels
function setupCollapsibles() {
    document.querySelectorAll(".section-trigger").forEach(trigger => {
        trigger.addEventListener("click", () => {
            const section = trigger.parentElement;
            section.classList.toggle("collapsed");
        });
    });
}

function computeRealMaxSieveSizeFromTable() {
    const standard = document.getElementById("selectSieveSeries")?.value || "ASTM";
    const isEuro = (standard === "UNE" || standard === "ISO");
    const series = isEuro
        ? [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063]
        : [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075];

    const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const colClasses = numAgg === 2
        ? ["sand-sieve", "gravilla-sieve"]
        : (numAgg === 4 ? ["sand-sieve", "gravilla-sieve", "grava-sieve", "grava2-sieve"] : ["sand-sieve", "gravilla-sieve", "grava-sieve"]);

    const rows = Array.from(document.querySelectorAll("#tableSieves tbody tr"));
    if (rows.length === 0) return 19.0;

    const colMaps = {};
    const colTotals = {};
    colClasses.forEach(cls => {
        colMaps[cls] = {};
        colTotals[cls] = 0;
    });

    rows.forEach(row => {
        const sz = parseFloat(row.dataset.sieve);
        if (isNaN(sz)) return;
        colClasses.forEach(cls => {
            const val = parseNumInput(row.querySelector(`.${cls}`)?.value, 0);
            colMaps[cls][sz] = (colMaps[cls][sz] || 0) + val;
            colTotals[cls] += val;
        });
    });

    let maxNominalD = 0;
    colClasses.forEach(cls => {
        const total = colTotals[cls];
        if (total <= 0) return;

        let cumRetPct = 0;
        let aggD = 0;
        for (let i = 0; i < series.length; i++) {
            const sz = series[i];
            let wt = 0;
            for (const k of Object.keys(colMaps[cls])) {
                if (Math.abs(parseFloat(k) - sz) < 0.01) {
                    wt += colMaps[cls][k];
                }
            }
            cumRetPct += (wt / total) * 100.0;
            // Norma CIRSOC 201 / IRAM 1627 / ASTM C125: D_nom es el tamiz inmediatamente superior
            // al primero donde el retenido acumulado supera el 5% (pasante < 95%).
            if (cumRetPct > 5.0001) {
                aggD = (i === 0) ? series[0] : series[i - 1];
                break;
            }
        }
        if (aggD === 0) {
            for (let i = series.length - 1; i >= 0; i--) {
                const sz = series[i];
                const wt = colMaps[cls][sz] || 0;
                if (wt > 0) {
                    aggD = sz;
                    break;
                }
            }
        }
        if (aggD > maxNominalD) maxNominalD = aggD;
    });

    return maxNominalD > 0 ? maxNominalD : 19.0;
}

function syncDetectedMaxSieveSize() {
    const detectedD = computeRealMaxSieveSizeFromTable();
    const el = document.getElementById("inputMaxSieveSize");
    if (el) {
        el.value = Number.isInteger(detectedD) ? String(detectedD) : Number(detectedD.toFixed(2)).toString();
    }
    return detectedD;
}

function updateSieveSeriesAndSizes() {
    const standard = document.getElementById("selectSieveSeries")?.value || "ASTM";
    const maxSieveVal = syncDetectedMaxSieveSize();
    const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const activeCols = numAgg === 2
        ? ["sand-sieve", "gravilla-sieve"]
        : (numAgg === 4 ? ["sand-sieve", "gravilla-sieve", "grava-sieve", "grava2-sieve"] : ["sand-sieve", "gravilla-sieve", "grava-sieve"]);

    const STANDARD_SIEVES = {
        "ASTM": [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075],
        "ACI": [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075],
        "IRAM": [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075],
        "UNE": [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063],
        "ISO": [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063]
    };

    const rowHasMaterial = {};
    document.querySelectorAll("#tableSieves tbody tr").forEach(row => {
        const sz = parseFloat(row.dataset.sieve);
        if (isNaN(sz)) return;
        rowHasMaterial[sz] = activeCols.some(cls => parseNumInput(row.querySelector(`.${cls}`)?.value, 0) > 0);
    });

    let activeSieves = STANDARD_SIEVES[standard] || STANDARD_SIEVES["ASTM"];

    // Filter by max sieve size (D) without hiding sieves that actually retain material
    activeSieves = activeSieves.filter(s => {
        if (rowHasMaterial[s]) return true;
        if (standard === "UNE" || standard === "ISO") {
            if (s > 40.0 && maxSieveVal <= 40.0) return false;
            if (s > 31.5 && s <= 40.0 && maxSieveVal <= 31.5) return false;
        } else {
            if (s > 50.0 && maxSieveVal <= 50.0) return false;
            if (s > 38.0 && s <= 50.0 && maxSieveVal <= 38.0) return false;
        }
        return true;
    });

    SIEVE_SIZES = [...activeSieves];

    // Show/hide rows dynamically
    const rows = document.querySelectorAll("#tableSieves tbody tr");
    rows.forEach(row => {
        const size = parseFloat(row.dataset.sieve);
        if (size === 0.0) {
            row.style.display = ""; // Always show Fondo (Pan)
        } else if (activeSieves.includes(size)) {
            row.style.display = "";
        } else {
            row.style.display = "none";
        }
    });

    updateSieveTableLabels();
}

function updateSieveTableLabels() {
    const series = document.getElementById("selectSieveSeries").value;
    const labels = SIEVE_SERIES_LABELS[series];
    if (!labels) return;
    
    const rows = document.querySelectorAll("#tableSieves tbody tr");
    rows.forEach(row => {
        const sizeKey = row.dataset.sieve;
        const newText = labels[sizeKey];
        if (newText) {
            const firstCell = row.cells[0];
            if (firstCell) {
                clearDomNode(firstCell);
                firstCell.appendChild(aridosEl("strong", { text: newText }));
            }
        }
    });
}

// Additives list render (construcción DOM segura sin innerHTML)
function renderAdditivesList() {
    const container = document.getElementById("additivesList");
    if (!container) return;
    clearDomNode(container);
    
    additives.forEach((add) => {
        const item = document.createElement("div");
        item.className = "additive-item";
        
        const spec = PREDEFINED_ADDITIVES[add.typeKey] || fallbackSpec;
        const basisLabel = (spec.dosageBasis === "water") ? "% agua" : "% cto.";

        const headerRow = aridosEl("div", {
            style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }
        }, [
            aridosEl("span", {
                style: { fontWeight: "600", fontSize: "0.82rem", color: "var(--text)" },
                text: `${add.name} (${basisLabel})`
            }),
            aridosEl("button", {
                type: "button",
                className: "btn btn-danger-xs btn-del-add",
                dataset: { id: add.id },
                style: {
                    height: "24px",
                    padding: "0 6px",
                    fontSize: "0.72rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0",
                    border: "none",
                    background: "none",
                    cursor: "pointer",
                    color: "var(--error)"
                },
                text: "🗑️",
                onClick: (e) => {
                    const id = e.currentTarget.dataset.id;
                    additives = additives.filter(a => a.id !== id);
                    renderAdditivesList();
                    checkSikaFumeVisibility();
                    if (!isManualCementOverride) autoAdjustCustomParamsFromStrength();
                    calculateAndUpdate();
                }
            })
        ]);

        const selectEl = aridosEl("select", {
            className: "form-input add-select-in",
            dataset: { id: add.id },
            "aria-label": "Tipo de aditivo químico",
            style: { fontSize: "0.8rem", height: "28px", padding: "4px", borderRadius: "4px" }
        });
        Object.keys(PREDEFINED_ADDITIVES).forEach(key => {
            if (key === "personalizado") return;
            const s = PREDEFINED_ADDITIVES[key];
            selectEl.appendChild(aridosEl("option", {
                value: key,
                selected: add.typeKey === key,
                text: s.name
            }));
        });
        selectEl.value = add.typeKey;
        selectEl.addEventListener("change", (e) => {
            const targetAdd = additives.find(a => a.id === e.target.dataset.id);
            if (!targetAdd) return;
            const key = e.target.value;
            const nextSpec = PREDEFINED_ADDITIVES[key];
            if (!nextSpec) return;

            targetAdd.typeKey = key;
            targetAdd.name = nextSpec.name;
            targetAdd.dosage = nextSpec.defaultDosage;
            targetAdd.density = nextSpec.density;
            targetAdd.minDosage = nextSpec.minDosage;
            targetAdd.maxDosage = nextSpec.maxDosage;
            targetAdd.type = nextSpec.type;
            targetAdd.dosageBasis = nextSpec.dosageBasis || "cement";

            renderAdditivesList();
            checkSikaFumeVisibility();
            if (!isManualCementOverride) autoAdjustCustomParamsFromStrength();
            calculateAndUpdate();
        });

        const doseInput = aridosEl("input", {
            type: "text",
            inputmode: "decimal",
            autocomplete: "off",
            "aria-label": `Dosis de aditivo (${basisLabel})`,
            placeholder: "ej. 0,80",
            value: String(add.dosage ?? 0),
            step: "0.05",
            min: String(spec.minDosage),
            max: String(spec.maxDosage),
            className: "form-input add-dose-in",
            dataset: { id: add.id },
            title: `Dosis (${basisLabel})`,
            style: { textAlign: "center", height: "28px", fontSize: "0.8rem", padding: "4px", borderRadius: "4px" },
            onInput: (e) => {
                const targetAdd = additives.find(a => a.id === e.target.dataset.id);
                if (!targetAdd) return;
                targetAdd.dosage = parseNumInput(e.target.value, 0);
                if (!isManualCementOverride) autoAdjustCustomParamsFromStrength();
                calculateAndUpdate();
            }
        });

        const controlsRow = aridosEl("div", {
            style: { display: "grid", gridTemplateColumns: "2fr 1fr", gap: "8px", alignItems: "center" }
        }, [selectEl, doseInput]);

        item.appendChild(headerRow);
        item.appendChild(controlsRow);

        if (add.typeKey === "personalizado") {
            const customNameIn = aridosEl("input", {
                type: "text",
                value: String(add.name ?? ""),
                className: "form-input add-name-in",
                dataset: { id: add.id },
                placeholder: "Nombre personalizado",
                style: { fontSize: "0.8rem", height: "28px", marginTop: "-2px", borderRadius: "4px" },
                onChange: (e) => {
                    const targetAdd = additives.find(a => a.id === e.target.dataset.id);
                    if (!targetAdd) return;
                    targetAdd.name = e.target.value;
                    checkSikaFumeVisibility();
                    calculateAndUpdate();
                }
            });
            item.appendChild(customNameIn);
        }

        item.appendChild(aridosEl("span", {
            className: "range-helper",
            style: { fontSize: "0.68rem", color: "var(--text-muted)", display: "block", marginTop: "-2px" },
            text: `Recomendado: ${spec.minDosage}% a ${spec.maxDosage}% ${spec.dosageBasis === "water" ? "del agua de amasado" : "del cemento"}`
        }));

        container.appendChild(item);
    });
}

function addAdditive() {
    const id = "add_" + Date.now();
    additives.push({
        id: id,
        typeKey: "protex_plast_plus",
        name: "PROTEX Plast Plus",
        dosage: 0.40,
        minDosage: 0.20,
        maxDosage: 0.70,
        density: 1.03,
        type: "plasticizer"
    });
    renderAdditivesList();
    checkSikaFumeVisibility();
    if (!isManualCementOverride) autoAdjustCustomParamsFromStrength();
    calculateAndUpdate();
}

function checkSikaFumeVisibility() {
    const container = document.getElementById("additivesInfoGuideContainer");
    if (!container) return;
    clearDomNode(container);
    
    if (additives.length === 0) {
        container.appendChild(aridosEl("p", {
            style: { color: "var(--text-muted)", fontSize: "0.8rem", lineHeight: "1.4", padding: "10px", textAlign: "center", margin: "0" },
            text: "Agregue aditivos para ver el resumen de su ficha técnica y funcionamiento."
        }));
        return;
    }
    
    const TECHNICAL_SHEETS = {
        "sikacrete_plus": {
            icon: "🧪",
            function: "Plastificante de alto desempeño y reductor de agua de rango medio.",
            howItWorks: "Actúa dispersando los granos de cemento por fuerzas electrostáticas, reduciendo la fricción interna y la demanda de agua (hasta un 12%). Incrementa la densidad, durabilidad y mejora las resistencias mecánicas tanto iniciales como finales.",
            instructions: "Incorporar diluido junto con el agua de amasado. No agregar sobre cemento seco."
        },
        "sikacrete_plast": {
            icon: "🧪",
            function: "Plastificante estándar y reductor de agua.",
            howItWorks: "Mejora la reología de la pasta de cemento fresco, facilitando la colocación y el vibrado del hormigón. Reduce la segregación capilar y disminuye la exudación de agua en la superficie.",
            instructions: "Dosificar e incorporar diluido en el agua de amasado principal."
        },
        "sikafume_silice": {
            icon: "🧱",
            function: "Adición puzolánica ultrafina a base de microsílice de alta pureza.",
            howItWorks: "Reacciona químicamente con el hidróxido de calcio libre del cemento para formar silicato de calcio hidratado (gel C-S-H) estable de alta resistencia. Aporta compacidad extrema al rellenar los vacíos microscópicos entre partículas de cemento, aumentando drásticamente la resistencia al desgaste, ataque por sulfatos, cloruros y ácidos.",
            instructionsPrefix: "Mezclado especial obligatorio:",
            instructions: " Ver guía detallada al pie de esta tarjeta."
        },
        "protex_plast_plus": {
            icon: "🧪",
            function: "Plastificante de alta eficacia y economizador de cemento.",
            howItWorks: "Permite reducir el agua de amasado de forma sustancial (8% al 15%) a igual asentamiento. Esto minimiza la relación agua/cemento y promueve resistencias mecánicas más elevadas a todas las edades, optimizando el costo de la mezcla.",
            instructions: "Añadir prediluido junto con la última fracción de agua de amasado."
        },
        "protex_hidro": {
            icon: "💧",
            function: "Hidrófugo de masa inorgánico líquido.",
            howItWorks: "Ocluye los poros y conductos capilares de la pasta de cemento al reaccionar con el hidróxido de calcio libre y formar sales de calcio insolubles que bloquean mecánicamente el paso capilar del agua, impidiendo filtraciones de humedad sin alterar las resistencias.",
            instructions: "Agregar prediluido en el agua de amasado principal."
        },
        "protex_1": {
            icon: "💧",
            function: "Hidrófugo de masa en pasta de base inorgánica.",
            howItWorks: "Actúa reaccionando químicamente con el cemento hidratado para formar compuestos insolubles altamente estables que taponan los canales capilares, deteniendo de manera permanente la absorción y succión de agua por capilaridad.",
            instructions: "Disolver completamente en la totalidad del agua de amasado del pastón antes de añadir los sólidos."
        },
        "protex_20_s_plus": {
            icon: "🧪",
            function: "Plastificante y reductor de agua de mediano rango.",
            howItWorks: "Lubrica la interfaz entre partículas sólidas aumentando el asentamiento fresco y mejorando la cohesión. Permite una dosificación controlada de agua disminuyéndola del 5% al 12% para incrementar resistencias iniciales.",
            instructions: "Dosificar prediluido en el agua de amasado."
        },
        "protex_19_s": {
            icon: "🧪",
            function: "Plastificante reductor de agua clásico.",
            howItWorks: "Mejora la humectación de los granos de cemento, evitando aglomeraciones y reduciendo la fricción interna. Aumenta la consistencia y trabajabilidad para vaciados residenciales o comerciales comunes.",
            instructions: "Incorporar diluido con el agua de amasado."
        },
        "protex_3": {
            icon: "🏔️",
            function: "Incorporador de aire a base de resinas naturales saponificadas.",
            howItWorks: "Genera un sistema estable de microburbujas de aire (entre 20 y 200 micrones) distribuidas uniformemente en la pasta. Absorbe las presiones hidrostáticas causadas por el congelamiento del agua interna, actuando como anticongelante mecánico y mejorando el coeficiente de forma.",
            instructions: "Añadir disuelto estrictamente en el agua de amasado principal. Evitar añadir sobre seco."
        },
        "protex_2011": {
            icon: "🧪",
            function: "Superplastificante de alto rango y reductor de agua de alta eficacia.",
            howItWorks: "Produce una dispersión electrostática y estérica muy elevada en las partículas de cemento, logrando una reducción de agua de hasta el 20-30%. Facilita la elaboración de hormigones autocompactantes (H30+) y extremadamente fluidos sin segregación.",
            instructions: "Adicionar junto con la última porción de agua o directamente al pastón ya premezclado."
        },
        "protex_rapid_30sc": {
            icon: "⚡",
            function: "Acelerador de fraguado y de resistencias iniciales exento de cloruros.",
            howItWorks: "Cataliza el proceso de disolución y cristalización de los silicatos cálcicos, elevando rápidamente la velocidad de hidratación del cemento para alcanzar fragües cortos y altas resistencias tempranas en pocas horas.",
            instructions: "Agregar diluido en el agua de amasado. Aumenta la temperatura de fraguado."
        },
        "protex_bombeo": {
            icon: "🛢️",
            function: "Aditivo plastificante, estabilizador y lubricante para hormigón bombeado.",
            howItWorks: "Aumenta la viscosidad plástica y la cohesión interna de la mezcla líquida, impidiendo que el agua y la lechada de cemento se separen de los agregados bajo altas presiones dentro de la tubería, reduciendo taponamientos y fricciones.",
            instructions: "Dosificar mezclado homogéneamente en el agua de amasado."
        },
        "protex_plast_50l": {
            icon: "🧪",
            function: "Plastificante y retardador de fraguado moderado.",
            howItWorks: "Dispersa los granos de cemento y retrasa levemente la hidratación inicial. Es ideal para hormigón transportado de trayectos intermedios y vaciados en climas cálidos suaves.",
            instructions: "Disolver en el agua de amasado."
        },
        "protex_frio_10": {
            icon: "❄️",
            function: "Anticongelante exento de cloruros para hormigón en climas fríos.",
            howItWorks: "Disminuye el punto de congelación del agua libre en el hormigón fresco y acelera la velocidad de hidratación del cemento a bajas temperaturas, evitando la cristalización del hielo que dañaría la adherencia de la pasta.",
            instructions: "Dosificar prediluido en el agua. Mantener la mezcla protegida con mantas térmicas."
        },
        "protex_retard": {
            icon: "🔥",
            function: "Retardante de fraguado controlado de base orgánica.",
            howItWorks: "Interfiere de forma transitoria en la nucleación de los cristales de cemento hidratado, extiendo el período plástico de la mezcla (tiempo de transporte y colocación) en climas extremadamente cálidos.",
            instructions: "Agregar disuelto en el agua. Monitorear los tiempos de curado."
        },
        "sika_plastiment_bv": {
            icon: "🧪",
            function: "Plastificante universal y reductor de agua (tipo A).",
            howItWorks: "Actúa dispersando las partículas de cemento por fuerzas electrostáticas (base lignosulfonatos), disminuyendo la fricción interna y la demanda de agua (6% a 12%). Incrementa la resistencia a compresión (15% a 30%) a igual consistencia, y reduce la exudación y permeabilidad sin incorporar aire.",
            instructions: "Incorporar diluido junto con el agua de amasado principal. Evitar sobredosificaciones para no retardar el fraguado en exceso."
        },
        "sikament_235_e": {
            icon: "🧪",
            function: "Aditivo polifuncional plastificante y superfluidificante (tipo A y tipo F).",
            howItWorks: "Brinda doble acción: como plastificante (dosis bajas de 0.3% a 0.6%) y como superfluidificante/reductor de agua de alto rango (dosis de 0.5% a 1.4%). Otorga fluidez elevada sin segregación ni aumento de la relación a/c, manteniendo el asentamiento (60-150 mm) extendido durante 45-60 minutos.",
            instructions: "Dosificar conjuntamente con el agua de amasado o agregarlo directamente a la mezcla fresca (mezclar 1 min/m³ para fluidificar)."
        },
        "sikament_av_08": {
            icon: "🧪",
            function: "Aditivo polifuncional plastificante y reductor de agua de medio rango (tipo A y tipo F).",
            howItWorks: "Especialmente diseñado para hormigón elaborado. Permite una reducción considerable del contenido de agua (6% al 20%) y extiende la trabajabilidad por hasta 60 minutos sin retrasar el fraguado inicial. No corroe las armaduras.",
            instructions: "Incorporar diluido con el agua de amasado. Si se usa para fluidificar, mezclar a velocidad rápida por 1 minuto por m³ antes del vaciado."
        },
        "sikagrind_700_ar": {
            icon: "⚙️",
            function: "Aditivo ayuda molienda y mejorador de calidad para la producción de cemento.",
            howItWorks: "Actúa neutralizando las cargas electrostáticas polares en la superficie de los granos de cemento durante su molienda. Elimina el recubrimiento de los cuerpos moledores (coating), reduce la fracción mayor a 32 micrones y optimiza la finura, incrementando la resistencia del cemento final a edades tempranas y 28 días.",
            instructions: "Uso exclusivo en planta de fabricación de cemento mediante dosificación continua en la alimentación del molino. No dosificar en hormigoneras de obra."
        },
        "sikagrind_171": {
            icon: "⚙️",
            function: "Aditivo ayuda molienda y mejorador de resistencias iniciales para la fabricación de cementos.",
            howItWorks: "Poderoso agente dispersante de alta eficacia en la molienda de cemento (circuito abierto/cerrado). Aumenta la velocidad de hidratación del cemento al dispersar químicamente las partículas finas, lo que incrementa las resistencias iniciales (1-3 días) y acorta levemente los tiempos de fragüe, previniendo retrasos en climas fríos.",
            instructions: "Uso exclusivo industrial en la molienda de clinker/adiciones. Se inyecta de forma continua cerca de la entrada del molino."
        },
        "personalizado": {
            icon: "🧪",
            function: "Aditivo de características personalizadas configurado por el usuario.",
            howItWorks: "Desempeña y reduce agua según la eficiencia dosificada y los coeficientes proporcionados. Consulta la ficha técnica del fabricante.",
            instructions: "Utilizar según las indicaciones del proveedor del aditivo."
        }
    };
    
    additives.forEach(add => {
        const spec = TECHNICAL_SHEETS[add.typeKey] || TECHNICAL_SHEETS["personalizado"];
        const realDose = parseNumInput(add.dosage, 0);
        const colorClass = add.type === "plasticizer" ? "rgba(59, 130, 246, 0.05)" : (add.type === "fume" ? "rgba(245, 158, 11, 0.05)" : "rgba(16, 185, 129, 0.05)");
        const borderClass = add.type === "plasticizer" ? "rgba(59, 130, 246, 0.2)" : (add.type === "fume" ? "rgba(245, 158, 11, 0.2)" : "rgba(16, 185, 129, 0.2)");
        const titleColor = add.type === "plasticizer" ? "#60a5fa" : (add.type === "fume" ? "var(--warning)" : "#34d399");

        const instrChildren = [aridosEl("strong", { text: "Instrucciones de Uso: " })];
        if (spec.instructionsPrefix) {
            instrChildren.push(aridosEl("strong", { text: spec.instructionsPrefix }));
        }
        instrChildren.push(document.createTextNode(spec.instructions));

        const card = aridosEl("div", {
            style: {
                backgroundColor: colorClass,
                border: `1px solid ${borderClass}`,
                padding: "12px",
                borderRadius: "8px",
                fontSize: "0.78rem",
                lineHeight: "1.45",
                marginBottom: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "4px"
            }
        }, [
            aridosEl("div", {
                style: {
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontWeight: "bold",
                    fontSize: "0.85rem",
                    color: titleColor,
                    borderBottom: `1px solid ${borderClass}`,
                    paddingBottom: "4px",
                    marginBottom: "4px"
                }
            }, [
                aridosEl("span", { text: spec.icon }),
                aridosEl("span", { text: `${add.name} (${realDose.toFixed(2)}%)` })
            ]),
            aridosEl("div", {}, [aridosEl("strong", { text: "Función Principal: " }), document.createTextNode(spec.function)]),
            aridosEl("div", {}, [aridosEl("strong", { text: "Ficha Técnica & Funcionamiento: " }), document.createTextNode(spec.howItWorks)]),
            aridosEl("div", {}, instrChildren)
        ]);
        container.appendChild(card);
    });
    
    const hasFume = additives.some(a => {
        const name = String(a.name || "").toLowerCase();
        return name.includes("fume") || name.includes("silice") || name.includes("sílice") || name.includes("humo");
    });
    
    if (hasFume) {
        const ol = aridosEl("ol", {
            style: { marginLeft: "15px", marginTop: "6px", display: "flex", flexDirection: "column", gap: "4px", paddingLeft: "0" }
        }, [
            aridosEl("li", {}, [
                aridosEl("strong", { text: "1. Agua Base:" }),
                document.createTextNode(" Cargar el 90% del agua del pastón + toda la dosis de "),
                aridosEl("strong", { text: "Microsílice" }),
                document.createTextNode(" + 1/3 (33%) del plastificante. Mezclar durante 1 minuto completo.")
            ]),
            aridosEl("li", {}, [
                aridosEl("strong", { text: "2. Pasta Cementicia:" }),
                document.createTextNode(" Incorporar todo el "),
                aridosEl("strong", { text: "Cemento" }),
                document.createTextNode(" + el siguiente 1/3 (33%) del plastificante. Mezclar hasta obtener una pasta uniforme.")
            ]),
            aridosEl("li", {}, [
                aridosEl("strong", { text: "3. Incorporación de Áridos:" }),
                document.createTextNode(" Agregar la "),
                aridosEl("strong", { text: "Arena" }),
                document.createTextNode(", la "),
                aridosEl("strong", { text: "Gravilla" }),
                document.createTextNode(" y la "),
                aridosEl("strong", { text: "Grava" }),
                document.createTextNode(". Mezclar durante 2 minutos.")
            ]),
            aridosEl("li", {}, [
                aridosEl("strong", { text: "4. Ajuste Final:" }),
                document.createTextNode(" Añadir el resto de Plastificante/Hidrófugo. Mezclar 1 min a máxima velocidad antes de vaciar.")
            ])
        ]);

        container.appendChild(aridosEl("div", {
            style: {
                backgroundColor: "rgba(245, 158, 11, 0.08)",
                border: "2px dashed var(--warning)",
                padding: "12px",
                borderRadius: "8px",
                fontSize: "0.78rem",
                lineHeight: "1.45",
                marginTop: "10px"
            }
        }, [
            aridosEl("strong", {
                style: { color: "var(--warning)", display: "flex", alignItems: "center", gap: "5px", marginBottom: "6px" },
                text: "⚠️ ORDEN CRÍTICO DE MEZCLADO (Microsílice)"
            }),
            document.createTextNode("Para garantizar la correcta dispersión y evitar la formación de grumos insolubles:"),
            ol
        ]));
    }
}

function getACICoarseAggregateVolume(maxSieve, sandFM) {
    // Columns: Sand FM [2.40, 2.60, 2.80, 3.00]
    // Rows: Max Sieve Size D [9.5, 12.5, 19.0, 25.0, 37.5]
    // Table values from ACI 211.1 Table 6.3.6
    const fms = [2.4, 2.6, 2.8, 3.0];
    const sizes = [9.5, 12.5, 19.0, 25.0, 37.5];
    const table = [
        [0.50, 0.48, 0.46, 0.44], // 9.5 mm
        [0.59, 0.57, 0.55, 0.53], // 12.5 mm
        [0.66, 0.64, 0.62, 0.60], // 19.0 mm
        [0.71, 0.69, 0.67, 0.65], // 25.0 mm
        [0.75, 0.73, 0.71, 0.69]  // 37.5 mm
    ];
    
    const fm = Math.max(2.4, Math.min(3.0, sandFM));
    
    // Find closest size index
    let sizeIdx = 0;
    for (let i = 0; i < sizes.length; i++) {
        if (maxSieve <= sizes[i]) {
            sizeIdx = i;
            break;
        }
        sizeIdx = i;
    }
    
    // Interpolate for fm
    let fmIdx = 0;
    for (let i = 0; i < fms.length - 1; i++) {
        if (fm >= fms[i] && fm <= fms[i+1]) {
            fmIdx = i;
            break;
        }
        fmIdx = i;
    }
    
    const v1 = table[sizeIdx][fmIdx];
    const v2 = table[sizeIdx][fmIdx+1];
    const f1 = fms[fmIdx];
    const f2 = fms[fmIdx+1];
    
    const v = v1 + (v2 - v1) * (fm - f1) / (f2 - f1);
    return v;
}

function calculateTheoreticalStrength(overrideWC = null) {
    const cementCategory = document.getElementById("selectCementCategory")?.value || "CPC40";
    const K = (window.CEMENT_K && window.CEMENT_K[cementCategory]) || 96;
    
    const parsedOverride = overrideWC !== null ? parseOptionalNum(overrideWC) : null;
    const wc = (parsedOverride !== null && parsedOverride > 0)
        ? parsedOverride
        : parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45);
    const airPct = parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5);
    const airCorrection = Math.max(0.40, 1 - 0.05 * Math.max(0, airPct - 1.5));
    
    const fcm_cemento = K / Math.pow(8.5, wc);
    const fcm_achieved = fcm_cemento * 1.20 * airCorrection;
    const fce_achieved = Math.max(0, fcm_achieved - 6.6);
    
    return { fce: fce_achieved, fcm: fcm_achieved };
}

function autoAdjustCustomParamsFromStrength() {
    isManualCementOverride = false;
    lastStrengthGoverningReason = "";

    const targetInput = document.getElementById("inputTargetStrength");
    const fce = targetInput ? parseNumInput(targetInput.value, 21) : 21;
    const S = 4.0;
    const fcm = Math.max(1.0, fce + 1.65 * S);
    
    const cementCategory = document.getElementById("selectCementCategory")?.value || "CPC40";
    const K = (window.CEMENT_K && window.CEMENT_K[cementCategory]) || 96;
    
    // Air content check
    let airPct = parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5);
    const airCorrection = Math.max(0.40, 1 - 0.05 * Math.max(0, airPct - 1.5));
    
    // Abrams' formula inversion: wc_abrams = ln(K / fcm_cemento) / ln(8.5)
    const fcm_cemento = Math.max(1.0, fcm / (1.20 * airCorrection));
    let wc_raw = Math.log(K / fcm_cemento) / Math.log(8.5);
    let wc_abrams = Math.max(0.30, Math.min(0.85, wc_raw));
    
    const normEnv = getActiveNormativeEnvelope();
    const maxAllowedWC = normEnv.maxWC;
    
    let targetWC = Math.min(wc_abrams, maxAllowedWC);
    
    // Now calculate estimated water demand to find minimum cement
    const maxSieveSizeD = Math.max(1.0, parseNumInput(document.getElementById("inputMaxSieveSize")?.value, 38.0));
    
    // Determine estimated slump based on structural element
    let slumpCm = 8.0;
    const elementVal = document.getElementById("selectStructuralElement")?.value || "";
    const isPersonalizado = (elementVal === "personalizado");
    if (elementVal === "pavimentos" || elementVal === "pisos_ind") slumpCm = 4.0;
    else if (elementVal === "proyectado") slumpCm = 2.0;
    else if (elementVal === "tabiques" || elementVal === "columnas_alta") slumpCm = 12.0;
    
    let waterTargetM3 = 185;
    if (maxSieveSizeD <= 9.5) waterTargetM3 = 210;
    else if (maxSieveSizeD <= 19.0) waterTargetM3 = 195;
    else if (maxSieveSizeD <= 25.0) waterTargetM3 = 190;
    else if (maxSieveSizeD <= 38.0) waterTargetM3 = 180;
    
    if (slumpCm > 8.0) waterTargetM3 += 10;
    else if (slumpCm < 5.0) waterTargetM3 -= 10;
    
    // Account for plasticizers reduction (consistent with design water)
    let waterReduction = 1.0;
    additives.forEach(add => {
        const spec = PREDEFINED_ADDITIVES[add.typeKey] || fallbackSpec;
        if (spec.type === "plasticizer" && add.dosage > 0) {
            const clampedDosage = Math.max(spec.minDosage, Math.min(spec.maxDosage, add.dosage));
            const reductionPct = spec.getReduction(clampedDosage);
            waterReduction = waterReduction * (1 - (reductionPct / 100));
        }
    });
    waterReduction = Math.max(0.60, Math.min(1.0, waterReduction));
    const designWaterM3 = waterTargetM3 * waterReduction;
    
    let cementBaseM3 = Math.round(designWaterM3 / targetWC);
    let clampedToMinCement = false;
    const minCement = (normEnv.norma === "CODE_21_UNE")
        ? Math.max(250, normEnv.minCement || 250)
        : ((normEnv.tipoHormigon === "simple" || fce <= 15) ? Math.max(220, normEnv.minCement || 220) : Math.max(280, normEnv.minCement || 280));
    if (!isPersonalizado) {
        if (cementBaseM3 < minCement) {
            cementBaseM3 = minCement;
            targetWC = designWaterM3 / cementBaseM3;
            clampedToMinCement = true;
        }
    } else {
        cementBaseM3 = Math.max(150, cementBaseM3);
    }

    if (wc_abrams > maxAllowedWC + 0.005) {
        lastStrengthGoverningReason = `Gobierna Exposición ${normEnv.clases.join("+")} (a/c máx. ${maxAllowedWC.toFixed(2)})`;
    } else if (!isPersonalizado && clampedToMinCement) {
        const normTag = normEnv.norma === "CODE_21_UNE" ? "CódE-21" : "CIRSOC 200-24 / 201-25";
        lastStrengthGoverningReason = `Gobierna cemento mín. ${normTag} (${minCement} kg/m³)`;
    } else if (wc_raw < 0.30) {
        lastStrengthGoverningReason = `Límite físico a/c mín. 0.30`;
    }
    
    // Sync values to UI inputs
    const elWC = document.getElementById("inputCustomWC");
    const elCement = document.getElementById("inputCustomCement");
    if (elWC) elWC.value = targetWC.toFixed(2);
    if (elCement) elCement.value = cementBaseM3;
}

function calculateDosificacionLocal(p) {
    const sieveSizes = p.sieveSizes || [37.5, 25.0, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];
    const sandPassing = p.sandPassing || Array(10).fill(100);
    const gravillaPassing = p.gravillaPassing || Array(10).fill(0);
    const gravaPassing = p.gravaPassing || Array(10).fill(0);
    const grava2Passing = p.grava2Passing || Array(10).fill(0);
    const numAgg = p.numAggregates || 3;
    const D = p.maxSieveSizeD || 19.0;
    const A = p.bolomeyA || 12.0;

    // LPDM Helper Functions (Larrard Compressible Packing Model)
    const loosening_effect = (z) => 0.7 * (1 - z) + 0.3 * Math.pow(1 - z, 12);
    const wall_effect = (z) => Math.pow(1 - z, 1.3);
    const get_representative_diameters = (sizes) => {
        const diams = [];
        const upper_limit = sizes[0] === 75.0 ? 100.0 : (sizes[0] === 50.0 ? 75.0 : 50.0);
        const all_sizes = [upper_limit, ...sizes, 0.0];
        for (let i = 0; i < sizes.length + 1; i++) {
            diams.push(Math.sqrt(all_sizes[i] * all_sizes[i + 1]));
        }
        return diams;
    };
    const calculate_larrard_packing_density = (sizes, combined_passing) => {
        const diams = get_representative_diameters(sizes);
        const default_alpha = 0.58;
        const fractions = [];
        let prev = 100.0;
        combined_passing.forEach(val => {
            fractions.push((prev - val) / 100.0);
            prev = val;
        });
        fractions.push(prev / 100.0);
        const c_i = [];
        const N = fractions.length;
        for (let i = 0; i < N; i++) {
            let loosening_sum = 0.0;
            for (let j = 0; j < i; j++) {
                loosening_sum += fractions[j] * loosening_effect(diams[i] / diams[j]);
            }
            let wall_sum = 0.0;
            for (let j = i + 1; j < N; j++) {
                wall_sum += fractions[j] * wall_effect(diams[j] / diams[i]);
            }
            const denominator = 1.0 - loosening_sum - (1.0 - default_alpha) * wall_sum;
            c_i.push(default_alpha / Math.max(0.01, denominator));
        }
        return Math.min(...c_i);
    };
    const calculate_larrard_packing_curve = (sizes, sand_passing, stone_passing) => {
        const packing_points = [];
        const diams = get_representative_diameters(sizes);
        const default_alpha = 0.58;
        const toFractions = (arr) => {
            const out = [];
            let prev = 100.0;
            arr.forEach(v => { out.push((prev - v) / 100.0); prev = v; });
            out.push(prev / 100.0);
            return out;
        };
        const sand_fractions = toFractions(sand_passing);
        const stone_fractions = toFractions(stone_passing);
        for (let s = 0; s <= 100; s += 2) {
            const sand_frac = s / 100.0;
            const stone_frac = 1.0 - sand_frac;
            const y = sand_fractions.map((sf, idx) => sand_frac * sf + stone_frac * stone_fractions[idx]);
            const c_i = [];
            const N = y.length;
            for (let i = 0; i < N; i++) {
                let loosening_sum = 0.0;
                for (let j = 0; j < i; j++) loosening_sum += y[j] * loosening_effect(diams[i] / diams[j]);
                let wall_sum = 0.0;
                for (let j = i + 1; j < N; j++) wall_sum += y[j] * wall_effect(diams[j] / diams[i]);
                const denominator = 1.0 - loosening_sum - (1.0 - default_alpha) * wall_sum;
                c_i.push(default_alpha / Math.max(0.01, denominator));
            }
            packing_points.push({ x: s, y: Math.min(...c_i) });
        }
        return packing_points;
    };

    const calcFM = (passing) => {
        let sum = 0;
        const isUneFamily = (p.sieveStandard === "UNE" || p.sieveStandard === "ISO" || p.norma === "CODE_21_UNE");
        const fmSieves = isUneFamily
            ? [63.0, 31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125]
            : [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];
        sieveSizes.forEach((sz, i) => {
            if (fmSieves.some(f => Math.abs(f - sz) < 0.02)) {
                sum += (100 - (passing[i] !== undefined ? passing[i] : 100));
            }
        });
        return sum / 100.0;
    };

    let sandRatio = 0.45, gravillaRatio = 0.25, gravaRatio = 0.30, grava2Ratio = 0.0;
    if (numAgg === 2) {
        gravillaRatio = p.gravillaRatio || 0.55;
        sandRatio = Math.max(0.15, 1.0 - gravillaRatio);
        gravaRatio = 0.0;
    } else if (numAgg === 3) {
        gravillaRatio = p.gravillaRatio || 0.25;
        gravaRatio = p.gravaRatio || 0.30;
        sandRatio = Math.max(0.15, 1.0 - gravillaRatio - gravaRatio);
    } else if (numAgg === 4) {
        gravillaRatio = p.gravillaRatio || 0.20;
        gravaRatio = p.gravaRatio || 0.25;
        grava2Ratio = p.grava2Ratio || 0.15;
        sandRatio = Math.max(0.15, 1.0 - gravillaRatio - gravaRatio - grava2Ratio);
    }

    let packingPoints = [];
    if (p.designMethod === "larrard") {
        const total_stone = gravillaRatio + gravaRatio + (numAgg === 4 ? grava2Ratio : 0.0);
        const w_g = total_stone > 0 ? (gravillaRatio / total_stone) : 0.33;
        const w_G = total_stone > 0 ? (gravaRatio / total_stone) : 0.33;
        const w_G2 = (numAgg === 4 && total_stone > 0) ? (grava2Ratio / total_stone) : 0.34;
        const stone_sieve_combined = sieveSizes.map((_, i) =>
            numAgg === 4
                ? w_g * (gravillaPassing[i] || 0) + w_G * (gravaPassing[i] || 0) + w_G2 * (grava2Passing[i] || 0)
                : w_g * (gravillaPassing[i] || 0) + w_G * (gravaPassing[i] || 0)
        );
        packingPoints = calculate_larrard_packing_curve(sieveSizes, sandPassing, stone_sieve_combined);
        let max_packing = 0.0;
        let best_sand_pct = 40.0;
        packingPoints.forEach(pt => {
            if (pt.y > max_packing) { max_packing = pt.y; best_sand_pct = pt.x; }
        });
        sandRatio = best_sand_pct / 100.0;
        if (numAgg === 2) {
            gravillaRatio = 1.0 - sandRatio;
            gravaRatio = 0.0;
            grava2Ratio = 0.0;
        } else {
            gravillaRatio = (1.0 - sandRatio) * w_g;
            gravaRatio = (1.0 - sandRatio) * w_G;
            if (numAgg === 4) grava2Ratio = (1.0 - sandRatio) * w_G2;
        }
    }

    const combinedSievePassing = sieveSizes.map((_, i) => {
        let val = sandRatio * (sandPassing[i] || 0) + gravillaRatio * (gravillaPassing[i] || 0);
        if (numAgg >= 3) val += gravaRatio * (gravaPassing[i] || 0);
        if (numAgg === 4) val += grava2Ratio * (grava2Passing[i] || 0);
        return Math.min(100, Math.max(0, val));
    });

    const combinedFM = calcFM(combinedSievePassing);

    const bolomeyIdealPassing = sieveSizes.map(d => Math.min(100, A + (100 - A) * Math.sqrt(d / D)));
    const fullerIdealPassing = sieveSizes.map(d => Math.min(100, 100 * Math.sqrt(d / D)));
    const delapenaIdealPassing = sieveSizes.map(d => Math.min(100, A + (100 - A) * Math.pow(d / D, 0.40)));

    if (packingPoints.length === 0) {
        const total_stone = gravillaRatio + gravaRatio + (numAgg === 4 ? grava2Ratio : 0.0);
        const w_g = total_stone > 0 ? (gravillaRatio / total_stone) : 0.33;
        const w_G = total_stone > 0 ? (gravaRatio / total_stone) : 0.33;
        const w_G2 = (numAgg === 4 && total_stone > 0) ? (grava2Ratio / total_stone) : 0.34;
        const stone_combined = sieveSizes.map((_, i) =>
            numAgg === 4
                ? w_g * (gravillaPassing[i] || 0) + w_G * (gravaPassing[i] || 0) + w_G2 * (grava2Passing[i] || 0)
                : w_g * (gravillaPassing[i] || 0) + w_G * (gravaPassing[i] || 0)
        );
        packingPoints = calculate_larrard_packing_curve(sieveSizes, sandPassing, stone_combined);
    }

    const coarseAath = (numAgg === 2) ? (p.gravillaAATHType || "triturado_granitico") : (p.gravaAATHType || "triturado_granitico");
    const isCrushed = !String(coarseAath).startsWith("rodado");

    const interpolateWater = (mf, slump) => {
        const mfs = [3.0, 4.0, 5.0, 6.0, 6.5];
        const slumps = [2, 5, 10, 15, 20];
        const grid = [
            [204, 218, 234, 244, 250],
            [174, 187, 202, 212, 220],
            [151, 164, 178, 188, 195],
            [134, 145, 156, 165, 172],
            [127, 138, 148, 157, 163]
        ];
        const cmf = Math.max(3.0, Math.min(6.5, mf));
        const csl = Math.max(2, Math.min(20, slump));
        let mi = 0; for (let i = 0; i < 4; i++) if (cmf >= mfs[i] && cmf <= mfs[i+1]) { mi = i; break; }
        let si = 0; for (let i = 0; i < 4; i++) if (csl >= slumps[i] && csl <= slumps[i+1]) { si = i; break; }
        const q11 = grid[mi][si], q21 = grid[mi+1][si], q12 = grid[mi][si+1], q22 = grid[mi+1][si+1];
        const x1 = mfs[mi], x2 = mfs[mi+1], y1 = slumps[si], y2 = slumps[si+1];
        const r1 = ((x2 - cmf)/(x2 - x1))*q11 + ((cmf - x1)/(x2 - x1))*q21;
        const r2 = ((x2 - cmf)/(x2 - x1))*q12 + ((cmf - x1)/(x2 - x1))*q22;
        return ((y2 - csl)/(y2 - y1))*r1 + ((csl - y1)/(y2 - y1))*r2;
    };

    const slumpRef = p.slumpTarget ? parseNumInput(p.slumpTarget, 10.0) : 10.0;
    let baseWaterM3 = interpolateWater(combinedFM, slumpRef) * (isCrushed ? 1.07 : 1.0);
    if ((p.airPct || 1.5) > 1.0) {
        baseWaterM3 *= (1.0 - 0.025 * ((p.airPct || 1.5) - 1.0));
    }

    let waterReduction = 1.0;
    (p.additives || []).forEach(add => {
        const dosage = parseNumInput(add.dosage, 0);
        if (dosage <= 0) return;
        if (add.waterReductionPct !== undefined && add.waterReductionPct !== null) {
            const redPct = Math.max(0.0, parseNumInput(add.waterReductionPct, 0));
            waterReduction *= (1.0 - (redPct / 100.0));
        } else if (add.type === "plasticizer") {
            const minD = add.minDosage ?? 0.5;
            const maxD = add.maxDosage ?? 1.2;
            const clampedD = Math.max(minD, Math.min(maxD, dosage));
            const redPct = 8.0 + (clampedD - minD) * (12.0 / Math.max(0.01, maxD - minD));
            waterReduction *= (1.0 - (redPct / 100.0));
        }
    });
    waterReduction = Math.max(0.60, Math.min(1.0, waterReduction));

    const designWaterM3 = baseWaterM3 * waterReduction;
    let targetWC = p.targetWC || 0.45;
    let cementBaseM3;
    if (p.concreteClass === "Personalizado" || p.useCustomCement) {
        cementBaseM3 = Math.max(10.0, parseNumInput(p.customCement, 350.0));
    } else {
        cementBaseM3 = designWaterM3 / targetWC;
        if (!p.allowBelowMinCement) {
            const minCement = (p.concreteClass === "H8") ? 220.0 : 300.0;
            if (cementBaseM3 < minCement) {
                cementBaseM3 = minCement;
                targetWC = designWaterM3 / cementBaseM3;
            }
        } else {
            cementBaseM3 = Math.max(150.0, cementBaseM3);
        }
    }
    const waterTargetM3 = cementBaseM3 * targetWC;

    const densCement = p.densCement || 1400.0;
    const coefCement = p.coefCement || 0.47;
    const densSand = p.densSand || 1650.0;
    const coefSand = p.coefSand || 0.63;
    const densGravilla = p.densGravilla || 1600.0;
    const coefGravilla = p.coefGravilla || 0.51;
    const densGrava = p.densGrava || 1600.0;
    const coefGrava = p.coefGrava || 0.51;
    const densGrava2 = p.densGrava2 || 1600.0;
    const coefGrava2 = p.coefGrava2 || 0.51;

    const rawBatchVol = p.batchVolume !== undefined ? Number(p.batchVolume) : 80.0;
    const volM3 = (p.batch_volume_unit === "L") ? (rawBatchVol / 1000.0) : rawBatchVol;
    const isCode21 = p.norma === "CODE_21_UNE";
    const freshBaseFactor = 1.0;
    const effectiveVolM3 = volM3 * freshBaseFactor;
    const cementWeightBatch = cementBaseM3 * volM3;
    const targetWaterBatch = waterTargetM3 * volM3;

    let vsAdmixtureTotal = 0.0;
    const admixtureRecipes = (p.additives || []).map(add => {
        const dosage = add.dosage || 0.0;
        const basis = add.dosageBasis || "cement";
        const baseWeight = (basis === "water") ? targetWaterBatch : cementWeightBatch;
        const weightKg = baseWeight * (dosage / 100.0);
        const volL = weightKg / (add.density || 1.11);
        if (dosage > 0) vsAdmixtureTotal += (volL / 1000.0);
        return {
            id: add.id,
            name: add.name || "Aditivo",
            dosage: dosage,
            percentage: dosage,
            dosageBasis: basis,
            weight: weightKg,
            volume: volL
        };
    });

    const vsCement = (cementWeightBatch / densCement) * coefCement;
    const vsWater = (waterTargetM3 * volM3) / 1000.0;
    const vsAir = volM3 * ((p.airPct || 1.5) / 100.0);
    const vsAggregates = Math.max(0.0, effectiveVolM3 - vsCement - vsWater - vsAdmixtureTotal - vsAir);

    const sandDryWeight = ((vsAggregates * sandRatio) / coefSand) * densSand;
    const gravillaDryWeight = ((vsAggregates * gravillaRatio) / coefGravilla) * densGravilla;
    const gravaDryWeight = numAgg >= 3 ? (((vsAggregates * gravaRatio) / coefGrava) * densGrava) : 0.0;
    const grava2DryWeight = numAgg === 4 ? (((vsAggregates * grava2Ratio) / coefGrava2) * densGrava2) : 0.0;

    const moistSand = p.moistSand || 0.0;
    const moistGravilla = p.moistGravilla || 0.0;
    const moistGrava = p.moistGrava || 0.0;
    const moistGrava2 = p.moistGrava2 || 0.0;

    const absSand = p.absSand || 0.0;
    const absGravilla = p.absGravilla || 0.0;
    const absGrava = p.absGrava || 0.0;
    const absGrava2 = p.absGrava2 || 0.0;

    const bulkSand = sandDryWeight / densSand;
    const bulkGravilla = gravillaDryWeight / densGravilla;
    const bulkGrava = numAgg >= 3 ? (gravaDryWeight / densGrava) : 0.0;
    const bulkGrava2 = numAgg === 4 ? (grava2DryWeight / densGrava2) : 0.0;

    const w_sand_total = bulkSand * moistSand;
    const w_gravilla_total = bulkGravilla * moistGravilla;
    const w_grava_total = bulkGrava * moistGrava;
    const w_grava2_total = bulkGrava2 * moistGrava2;

    const w_sand_free = bulkSand * (moistSand - (densSand * absSand / 100.0));
    const w_gravilla_free = bulkGravilla * (moistGravilla - (densGravilla * absGravilla / 100.0));
    const w_grava_free = bulkGrava * (moistGrava - (densGrava * absGrava / 100.0));
    const w_grava2_free = bulkGrava2 * (moistGrava2 - (densGrava2 * absGrava2 / 100.0));

    const sandWetWeight = sandDryWeight + w_sand_total;
    const gravillaWetWeight = gravillaDryWeight + w_gravilla_total;
    const gravaWetWeight = gravaDryWeight + w_grava_total;
    const grava2WetWeight = grava2DryWeight + w_grava2_total;

    const totalFreeWater = w_sand_free + w_gravilla_free + w_grava_free + w_grava2_free;
    const netWaterFinal = Math.max(0.0, targetWaterBatch - totalFreeWater);
    const netWaterTheoretical = Math.max(0.0, targetWaterBatch);

    const g_frac = vsAggregates / volM3;
    const vw_frac = vsWater / volM3;
    const va_frac = (p.airPct || 1.5) / 100.0;
    const mfp = (0.001 < g_frac && g_frac < 0.99) ? ((0.23 * vw_frac + va_frac) / (1.0 - g_frac)) * 100.0 : 0.0;
    const agg_packing_density = calculate_larrard_packing_density(sieveSizes, combinedSievePassing);
    const mpt = (g_frac > 0.001 && agg_packing_density > g_frac) ? D * (Math.pow(agg_packing_density / g_frac, 1.0 / 3.0) - 1.0) : 0.0;

    const slumpPred = predictSlumpFromWater(combinedFM, waterTargetM3, waterReduction, isCrushed);
    const theoreticalDensity = (cementWeightBatch + sandDryWeight + gravillaDryWeight + gravaDryWeight + grava2DryWeight + targetWaterBatch) / Math.max(0.001, volM3);

    return {
        gravillaRatio, gravaRatio, grava2Ratio, sandRatio,
        combinedSievePassing, bolomeyIdealPassing, fullerIdealPassing, delapenaIdealPassing,
        combinedFM, designWaterM3, cementBaseM3, targetWC, effectiveWC: Number(targetWC.toFixed(4)), waterTargetM3,
        sandDryWeight, gravillaDryWeight, gravaDryWeight, grava2DryWeight,
        sandWetWeight, gravillaWetWeight, gravaWetWeight, grava2WetWeight,
        netWaterFinal, netWaterTheoretical,
        theoreticalDensity: Number(theoreticalDensity.toFixed(2)),
        slumpPred,
        admixtureRecipes,
        packingPoints,
        mpt, mfp,
        warnings: []
    };
}

let latestDosificarSeq = 0;

// CORE MATHEMATICS ENGINE - LARRARD LPDM
async function calculateAndUpdate() {
    const requestSeq = ++latestDosificarSeq;
    const designMethod = document.getElementById("selectDesignMethod")?.value || "bolomey";
    const divCustomBolomeyA = document.getElementById("divCustomBolomeyA");
    if (divCustomBolomeyA) {
        divCustomBolomeyA.style.display = (designMethod === "bolomey") ? "block" : "none";
    }
    
    // Update target slump display in Rheology card
    const slumpTargetInput = document.getElementById("inputSlumpTarget");
    if (slumpTargetInput) {
        const slumpTargetCm = parseNumInput(slumpTargetInput.value, 10.0);
        const displaySlumpTargetCm = document.getElementById("displaySlumpTargetCm");
        const displaySlumpTargetMm = document.getElementById("displaySlumpTargetMm");
        if (displaySlumpTargetCm) displaySlumpTargetCm.innerText = slumpTargetCm;
        if (displaySlumpTargetMm) displaySlumpTargetMm.innerText = slumpTargetCm * 10;
    }
    
    const numAggregates = parseInt(document.getElementById("selectNumAggregates")?.value || 3);
    const prevDVal = parseNumInput(document.getElementById("inputMaxSieveSize")?.value, 0);
    if (typeof updateSieveSeriesAndSizes === "function") {
        updateSieveSeriesAndSizes();
    }
    const splitSieveSize = parseNumInput(document.getElementById("inputSplitSieveSize")?.value, 4.75);
    const maxSieveSizeD = parseNumInput(document.getElementById("inputMaxSieveSize")?.value, 19.0);
    if (Math.abs(maxSieveSizeD - prevDVal) > 0.05 && !isManualCementOverride && typeof autoAdjustCustomParamsFromStrength === "function") {
        autoAdjustCustomParamsFromStrength();
    }
    const bolomeyA = parseNumInput(document.getElementById("inputCustomBolomeyA")?.value, 12.0);
    
    const concreteClass = "H" + (document.getElementById("inputTargetStrength")?.value || "21");
    const inputBatchVolumeEl = document.getElementById("inputBatchVolume");
    const batchVolumeL = Math.max(1.0, parseNumInput(inputBatchVolumeEl?.value, 80));
    const volM3 = batchVolumeL / 1000;
    
    // Update dynamic volume display in results card
    const resVolumeDisplay = document.getElementById("resVolumeDisplay");
    if (resVolumeDisplay && inputBatchVolumeEl) {
        const selectedOpt = inputBatchVolumeEl.options[inputBatchVolumeEl.selectedIndex];
        if (selectedOpt) {
            resVolumeDisplay.innerText = selectedOpt.text.replace("Maquinada: ", "");
        } else {
            resVolumeDisplay.innerText = batchVolumeL >= 1000 ? `${(batchVolumeL / 1000).toFixed(1)} m³` : `${batchVolumeL} L`;
        }
    }
    
    // Target WC, Air, Materials continue below
    const targetWC = parseNumInput(document.getElementById("inputCustomWC")?.value, 0.50);
    const airPct = parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5);
    
    const densCement = parseNumInput(document.getElementById("densCement")?.value, 1400.0);
    const coefCement = parseNumInput(document.getElementById("coefCement")?.value, 0.47);
    
    const densSand = parseNumInput(document.getElementById("densSand")?.value, 1650.0);
    const coefSand = parseNumInput(document.getElementById("coefSand")?.value, 0.63);
    
    const densGravilla = parseNumInput(document.getElementById("densGravilla")?.value, 1600.0);
    const coefGravilla = parseNumInput(document.getElementById("coefGravilla")?.value, 0.51);
    
    const densGrava = parseNumInput(document.getElementById("densGrava")?.value, 1600.0);
    const coefGrava = parseNumInput(document.getElementById("coefGrava")?.value, 0.51);
    
    const densGrava2 = parseNumInput(document.getElementById("densGrava2")?.value, 1600.0);
    const coefGrava2 = parseNumInput(document.getElementById("coefGrava2")?.value, 0.51);

    const cementDensitySolid = densCement / (Math.max(0.1, coefCement) * 1000);
    const sandDensitySolid = densSand / (Math.max(0.1, coefSand) * 1000);
    const stoneDensitySolid = densGrava / (Math.max(0.1, coefGrava) * 1000);
    const grava2DensitySolid = densGrava2 / (Math.max(0.1, coefGrava2) * 1000);
    
    const moistSand = parseNumInput(document.getElementById("moistSand")?.value, 0.0);
    const absSand = parseNumInput(document.getElementById("absSand")?.value, 0.0);
    const moistGravilla = parseNumInput(document.getElementById("moistGravilla")?.value, 0.0);
    const absGravilla = parseNumInput(document.getElementById("absGravilla")?.value, 0.0);
    const moistGrava = parseNumInput(document.getElementById("moistGrava")?.value, 0.0);
    const absGrava = parseNumInput(document.getElementById("absGrava")?.value, 0.0);
    const moistGrava2 = parseNumInput(document.getElementById("moistGrava2")?.value, 0.0);
    const absGrava2 = parseNumInput(document.getElementById("absGrava2")?.value, 0.0);
    
    const customCement = parseNumInput(document.getElementById("inputCustomCement")?.value, 350.0);
    
    // Sieve curves inputs (Retained weight to Passing percentage) - Filtered by active rows
    const activeRows = Array.from(document.querySelectorAll("#tableSieves tbody tr")).filter(row => {
        const size = parseFloat(row.dataset.sieve);
        return row.style.display !== "none" || size === 0.0;
    });
    const sandInputs = activeRows.map(row => row.querySelector(".sand-sieve"));
    const gravillaInputs = activeRows.map(row => row.querySelector(".gravilla-sieve"));
    const gravaInputs = activeRows.map(row => row.querySelector(".grava-sieve"));
    const grava2Inputs = activeRows.map(row => row.querySelector(".grava2-sieve"));
    
    const sandRetained = [];
    const gravillaRetained = [];
    const gravaRetained = [];
    const grava2Retained = [];
    
    let totalSandWt = 0;
    let totalGravillaWt = 0;
    let totalGravaWt = 0;
    let totalGrava2Wt = 0;
    
    for (let i = 0; i < sandInputs.length; i++) {
        const sandVal = parseNumInput(sandInputs[i]?.value, 0);
        const gravillaVal = parseNumInput(gravillaInputs[i]?.value, 0);
        const gravaVal = parseNumInput(gravaInputs[i]?.value, 0);
        const grava2Val = parseNumInput(grava2Inputs[i]?.value, 0);
        sandRetained.push(sandVal);
        gravillaRetained.push(gravillaVal);
        gravaRetained.push(gravaVal);
        grava2Retained.push(grava2Val);
        totalSandWt += sandVal;
        totalGravillaWt += gravillaVal;
        totalGravaWt += gravaVal;
        totalGrava2Wt += grava2Val;
    }
    
    // Display totals in UI
    const totalSandEl = document.getElementById("totalSandSample");
    if (totalSandEl) totalSandEl.innerText = Math.round(totalSandWt);
    const totalGravillaEl = document.getElementById("totalGravillaSample");
    if (totalGravillaEl) totalGravillaEl.innerText = Math.round(totalGravillaWt);
    const totalGravaEl = document.getElementById("totalGravaSample");
    if (totalGravaEl) totalGravaEl.innerText = Math.round(totalGravaWt);
    const totalGrava2El = document.getElementById("totalGrava2Sample");
    if (totalGrava2El) totalGrava2El.innerText = Math.round(totalGrava2Wt);
    
    // Prevent division by zero
    const cleanSandTotal = totalSandWt > 0 ? totalSandWt : 1000;
    const cleanGravillaTotal = totalGravillaWt > 0 ? totalGravillaWt : 1000;
    const cleanGravaTotal = totalGravaWt > 0 ? totalGravaWt : 1000;
    const cleanGrava2Total = totalGrava2Wt > 0 ? totalGrava2Wt : 1000;
    
    // Calculate cumulative passing percentages
    const sandPassing = [];
    const gravillaPassing = [];
    const gravaPassing = [];
    const grava2Passing = [];
    
    let cumRetainedSand = 0;
    let cumRetainedGravilla = 0;
    let cumRetainedGrava = 0;
    let cumRetainedGrava2 = 0;
    
    for (let i = 0; i < sandInputs.length; i++) {
        const pctSand = (sandRetained[i] / cleanSandTotal) * 100;
        cumRetainedSand += pctSand;
        const passingSandVal = Math.max(0, 100 - cumRetainedSand);
        
        const pctGravilla = (gravillaRetained[i] / cleanGravillaTotal) * 100;
        cumRetainedGravilla += pctGravilla;
        const passingGravillaVal = Math.max(0, 100 - cumRetainedGravilla);
        
        const pctGrava = (gravaRetained[i] / cleanGravaTotal) * 100;
        cumRetainedGrava += pctGrava;
        const passingGravaVal = Math.max(0, 100 - cumRetainedGrava);
        
        const pctGrava2 = (grava2Retained[i] / cleanGrava2Total) * 100;
        cumRetainedGrava2 += pctGrava2;
        const passingGrava2Val = Math.max(0, 100 - cumRetainedGrava2);
        
        // Save passing values for all sizes except Fondo
        if (i < SIEVE_SIZES.length) {
            sandPassing.push(passingSandVal);
            gravillaPassing.push(passingGravillaVal);
            gravaPassing.push(passingGravaVal);
            grava2Passing.push(passingGrava2Val);
        }
    }

    lastCalculatedPassingSand = [...sandPassing];
    lastCalculatedPassingGravilla = [...gravillaPassing];
    lastCalculatedPassingGrava = [...gravaPassing];
    lastCalculatedPassingGrava2 = [...grava2Passing];
    window.lastCalculatedPassingSand = lastCalculatedPassingSand;
    window.lastCalculatedPassingGravilla = lastCalculatedPassingGravilla;
    window.lastCalculatedPassingGrava = lastCalculatedPassingGrava;
    window.lastCalculatedPassingGrava2 = lastCalculatedPassingGrava2;
    
    const activeAdditives = additives.map(add => {
        const spec = PREDEFINED_ADDITIVES[add.typeKey] || fallbackSpec;
        const doseNum = Math.max(0.0, Math.min(50.0, parseNumInput(add.dosage, 0)));
        const minD = Math.max(0.0, Math.min(50.0, Number(add.minDosage ?? spec.minDosage ?? 0)));
        const maxD = Math.max(minD, Math.min(50.0, Number(add.maxDosage ?? spec.maxDosage ?? 50)));
        const clampedD = Math.max(minD, Math.min(maxD, doseNum));
        const redPct = (doseNum > 0 && spec.getReduction) ? Math.max(0.0, Math.min(45.0, spec.getReduction(clampedD))) : 0.0;
        const basisRaw = spec.dosageBasis || add.dosageBasis || "cement";
        return {
            id: add.id ? String(add.id) : null,
            typeKey: add.typeKey ? String(add.typeKey) : null,
            name: String(add.name || spec.name || "Aditivo").slice(0, 100),
            dosage: Number(doseNum.toFixed(4)),
            minDosage: Number(minD.toFixed(4)),
            maxDosage: Number(maxD.toFixed(4)),
            density: Math.max(0.1, Math.min(10.0, parseNumInput(add.density, spec.density || 1.11))),
            type: String(spec.type || add.type || "plasticizer").slice(0, 40),
            dosageBasis: (basisRaw === "water") ? "water" : "cement",
            waterReductionPct: Number(redPct.toFixed(2))
        };
    });

    const clampPassingArr = (arr) => arr.map(v => Math.max(0, Math.min(100, Number(Number(v).toFixed(4)))));
    const activeNorma = getActiveNorma();
    const activeClases = getActiveExposureClasses();
    const activeSieveStd = document.getElementById("selectSieveSeries")?.value || (activeNorma === "CODE_21_UNE" ? "UNE" : "ASTM");
    const validSieveStd = ["ASTM", "IRAM", "ACI", "UNE", "ISO"].includes(activeSieveStd) ? activeSieveStd : "ASTM";
    const batchVolUnitSel = document.getElementById("selectBatchVolumeUnit")?.value;
    const batchVolumeUnit = (batchVolUnitSel === "m3" || batchVolUnitSel === "L") ? batchVolUnitSel : "L";
    const batchVolumePayload = batchVolumeUnit === "m3"
        ? Math.max(0.001, Number((batchVolumeL / 1000).toFixed(6)))
        : Math.max(1.0, Number(batchVolumeL.toFixed(3)));
    const rawCementCat = document.getElementById("selectCementCategory")?.value || "CPC40";
    const validCementCat = ["CPC30", "CPC40", "CPN50", "LC3"].includes(rawCementCat) ? rawCementCat : "CPC40";
    const targetStrengthMpaVal = Math.max(1.0, Math.min(120.0, parseNumInput(document.getElementById("inputTargetStrength")?.value, 21)));
    const rawSlumpTarget = parseOptionalNum(document.getElementById("inputSlumpTarget")?.value);
    const slumpTargetPayload = (rawSlumpTarget !== null && rawSlumpTarget > 0 && rawSlumpTarget <= 30) ? rawSlumpTarget : null;
    const compensarMermaFresco = activeNorma === "CODE_21_UNE"
        ? Boolean(document.getElementById("chkCompensarMermaFresco")?.checked ?? false)
        : false;

    const payload = {
        norma: activeNorma,
        tipoHormigon: activeNorma === "CIRSOC_201" ? (document.getElementById("selectCirsocConcreteType")?.value || "armado") : "armado",
        clasesExposicion: activeClases,
        sieveStandard: validSieveStd,
        compensar_merma_fresco: compensarMermaFresco,
        moistUnit: "kg_m3",
        cementCategory: validCementCat,
        targetStrengthMpa: targetStrengthMpaVal,
        sieveSizes: SIEVE_SIZES.filter(sz => sz > 0),
        sandPassing: clampPassingArr(sandPassing),
        gravillaPassing: clampPassingArr(gravillaPassing),
        gravaPassing: numAggregates >= 3 ? clampPassingArr(gravaPassing) : null,
        grava2Passing: numAggregates === 4 ? clampPassingArr(grava2Passing) : null,
        numAggregates: Math.max(2, Math.min(4, parseInt(numAggregates, 10) || 3)),
        designMethod: ["bolomey", "fuller", "delapena", "aci", "larrard", "manual"].includes(designMethod) ? designMethod : "bolomey",
        splitSieveSize: Math.max(0.05, Math.min(150.0, splitSieveSize)),
        maxSieveSizeD: Math.max(0.5, Math.min(150.0, maxSieveSizeD)),
        bolomeyA: Math.max(0.0, Math.min(50.0, bolomeyA)),
        gravillaRatio: Math.max(0.0, Math.min(1.0, gravillaRatio)),
        gravaRatio: Math.max(0.0, Math.min(1.0, gravaRatio)),
        grava2Ratio: Math.max(0.0, Math.min(1.0, grava2Ratio)),
        concreteClass: concreteClass,
        batchVolume: batchVolumePayload,
        batch_volume_unit: batchVolumeUnit,
        targetWC: Math.max(0.10, Math.min(1.5, targetWC)),
        airPct: Math.max(0.0, Math.min(25.0, airPct)),
        slumpTarget: slumpTargetPayload,
        densCement: Math.max(100.0, Math.min(6000.0, densCement)),
        coefCement: Math.max(0.05, Math.min(1.0, coefCement)),
        densSand: Math.max(100.0, Math.min(6000.0, densSand)),
        coefSand: Math.max(0.05, Math.min(1.0, coefSand)),
        densGravilla: Math.max(100.0, Math.min(6000.0, densGravilla)),
        coefGravilla: Math.max(0.05, Math.min(1.0, coefGravilla)),
        densGrava: Math.max(100.0, Math.min(6000.0, densGrava)),
        coefGrava: Math.max(0.05, Math.min(1.0, coefGrava)),
        densGrava2: Math.max(100.0, Math.min(6000.0, densGrava2)),
        coefGrava2: Math.max(0.05, Math.min(1.0, coefGrava2)),
        moistSand: Math.max(0.0, Math.min(1000.0, moistSand)),
        absSand: Math.max(0.0, Math.min(100.0, absSand)),
        moistGravilla: Math.max(0.0, Math.min(1000.0, moistGravilla)),
        absGravilla: Math.max(0.0, Math.min(100.0, absGravilla)),
        moistGrava: Math.max(0.0, Math.min(1000.0, moistGrava)),
        absGrava: Math.max(0.0, Math.min(100.0, absGrava)),
        moistGrava2: Math.max(0.0, Math.min(1000.0, moistGrava2)),
        absGrava2: Math.max(0.0, Math.min(100.0, absGrava2)),
        customCement: Math.max(50.0, Math.min(1200.0, customCement)),
        additives: activeAdditives,
        useCustomCement: Boolean(isManualCementOverride),
        allowBelowMinCement: (document.getElementById("selectStructuralElement")?.value === "personalizado"),
        sandAATHType: typeof getEffectiveSlotAATHType === "function" ? getEffectiveSlotAATHType("arena") : (aridosLabData.arena.aggregateAATHType || "rodado_rio"),
        gravillaAATHType: typeof getEffectiveSlotAATHType === "function" ? getEffectiveSlotAATHType("gravilla") : (aridosLabData.gravilla.aggregateAATHType || "triturado_granitico"),
        gravaAATHType: typeof getEffectiveSlotAATHType === "function" ? getEffectiveSlotAATHType("grava") : (aridosLabData.grava.aggregateAATHType || "triturado_granitico"),
        grava2AATHType: typeof getEffectiveSlotAATHType === "function" ? getEffectiveSlotAATHType("grava2") : (aridosLabData.grava2 ? (aridosLabData.grava2.aggregateAATHType || "triturado_granitico") : "triturado_granitico")
    };

    try {
        let data;
        let backendWarnings = [];
        try {
            const response = await fetch("/api/hormigon/dosificar", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error("HTTP status " + response.status);
            }

            const body = await response.json();
            if (!body || !body.ok || !body.data) {
                throw new Error((Array.isArray(body?.errors) && body.errors[0]) || "Respuesta inválida de /api/hormigon/dosificar");
            }
            data = body.data;
            backendWarnings = Array.isArray(body.warnings) ? body.warnings : (Array.isArray(data.warnings) ? data.warnings : []);
        } catch (fetchErr) {
            console.warn("API /api/hormigon/dosificar no disponible. Ejecutando motor local JS:", fetchErr);
            data = calculateDosificacionLocal(payload);
            backendWarnings = Array.isArray(data?.warnings) ? data.warnings : [];
        }
        if (requestSeq !== latestDosificarSeq) return;
        lastDosificarResponse = data;
        
        gravillaRatio = data.gravillaRatio;
        gravaRatio = data.gravaRatio;
        grava2Ratio = data.grava2Ratio || 0.0;
        sandRatio = data.sandRatio;
        stoneRatio = gravillaRatio + gravaRatio + grava2Ratio;
        
        const combinedSievePassing = data.combinedSievePassing;
        const bolomeyIdealPassing = data.bolomeyIdealPassing;
        const fullerIdealPassing = data.fullerIdealPassing;
        const delapenaIdealPassing = data.delapenaIdealPassing;
        const combinedFM = data.combinedFM;
        const cementBaseM3 = data.cementBaseM3;
        const waterTargetM3 = data.waterTargetM3;
        const sandDryWeight = data.sandDryWeight;
        const gravillaDryWeight = data.gravillaDryWeight;
        const gravaDryWeight = data.gravaDryWeight;
        const grava2DryWeight = data.grava2DryWeight || 0.0;
        
        const sandWetWeight = data.sandWetWeight;
        const gravillaWetWeight = data.gravillaWetWeight;
        const gravaWetWeight = data.gravaWetWeight;
        const grava2WetWeight = data.grava2WetWeight || 0.0;
        
        const netWaterFinal = data.netWaterFinal;
        const netWaterTheoretical = data.netWaterTheoretical;
        const slumpPred = data.slumpPred;
        const admixtureRecipes = data.admixtureRecipes;
        lastCalculatedPackingPoints = data.packingPoints;
        
        // Sync UI cement / effective w/c with real backend response (never overwrite while typing)
        if (!isManualCementOverride && cementBaseM3) {
            const elCementIn = document.getElementById("inputCustomCement");
            if (elCementIn && document.activeElement !== elCementIn) {
                elCementIn.value = Math.round(cementBaseM3);
            }
        }
        const effectiveWC = data.effectiveWC || data.targetWC || targetWC;
        if (!isManualCementOverride && data.effectiveWC) {
            const elWcIn = document.getElementById("inputCustomWC");
            if (elWcIn && document.activeElement !== elWcIn) {
                elWcIn.value = Number(effectiveWC).toFixed(2);
            }
        }

        // Calculate and display theoretical strength achieved
        const theoreticalStr = calculateTheoreticalStrength(effectiveWC);
        const lblFc = document.getElementById("valTheoreticalStrengthFc");
        const lblFcm = document.getElementById("valTheoreticalStrengthFcm");
        if (lblFc) lblFc.innerText = theoreticalStr.fce.toFixed(1);
        if (lblFcm) lblFcm.innerText = theoreticalStr.fcm.toFixed(1);

        const lblGovNote = document.getElementById("valStrengthGoverningNote");
        if (lblGovNote) {
            const targetFcVal = parseNumInput(document.getElementById("inputTargetStrength")?.value, 21);
            if (isManualCementOverride) {
                lblGovNote.innerText = `Modo cemento manual activo (${Math.round(cementBaseM3)} kg/m³, a/c ${Number(effectiveWC).toFixed(2)})`;
                lblGovNote.style.display = "block";
            } else if (lastStrengthGoverningReason && Math.abs(theoreticalStr.fce - targetFcVal) >= 1.0) {
                lblGovNote.innerText = lastStrengthGoverningReason;
                lblGovNote.style.display = "block";
            } else if (Math.abs(theoreticalStr.fce - targetFcVal) >= 1.5) {
                const normEnv = getActiveNormativeEnvelope();
                if (effectiveWC <= normEnv.maxWC + 0.005) {
                    lblGovNote.innerText = `Gobierna Exposición ${normEnv.clases.join("+")} (a/c máx. ${normEnv.maxWC.toFixed(2)})`;
                    lblGovNote.style.display = "block";
                } else {
                    lblGovNote.style.display = "none";
                }
            } else {
                lblGovNote.style.display = "none";
            }
        }
        
        const resFc = document.getElementById("resStrengthFc");
        const resFcm = document.getElementById("resStrengthFcm");
        if (resFc) resFc.innerText = theoreticalStr.fce.toFixed(1);
        if (resFcm) resFcm.innerText = theoreticalStr.fcm.toFixed(1);
        
        // Densidad teórica siempre normalizada a 1 m³ desde backend (sin sumar pastón con m³)
        const theoreticalDensity = (Number.isFinite(Number(data.theoreticalDensity)) && Number(data.theoreticalDensity) > 0)
            ? Number(data.theoreticalDensity)
            : ((cementBaseM3 * volM3 + sandDryWeight + gravillaDryWeight + (numAggregates >= 3 ? gravaDryWeight : 0) + (numAggregates === 4 ? grava2DryWeight : 0) + waterTargetM3 * volM3) / Math.max(0.001, volM3));
        const densityHelpTextEl = document.getElementById("densityRealHelpText");
        if (densityHelpTextEl) {
            densityHelpTextEl.innerText = `(Teórica: ${Math.round(theoreticalDensity)} kg/m³)`;
        }
        const inputDensityReal = document.getElementById("inputDensityReal");
        if (inputDensityReal && !inputDensityReal.value) {
            inputDensityReal.value = Math.round(theoreticalDensity);
        }
        
        const resCementEl = document.getElementById("resCement");
        if (resCementEl) resCementEl.innerText = Math.round(cementBaseM3 * volM3);
        
        const resCementPerM3El = document.getElementById("resCementPerM3");
        if (resCementPerM3El) resCementPerM3El.innerText = Math.round(cementBaseM3);
        
        const resWaterCorrectedEl = document.getElementById("resWaterCorrected");
        if (resWaterCorrectedEl) resWaterCorrectedEl.innerText = netWaterFinal.toFixed(2);
        
        const resWaterTheoreticalEl = document.getElementById("resWaterTheoretical");
        if (resWaterTheoreticalEl) resWaterTheoreticalEl.innerText = netWaterTheoretical.toFixed(2);
        updateMixModeUI(isManualCementOverride, cementBaseM3, effectiveWC);
        
        const resSandEl = document.getElementById("resSand");
        if (resSandEl) resSandEl.innerText = sandWetWeight.toFixed(1);
        const resSandRatioEl = document.getElementById("resSandRatio");
        if (resSandRatioEl) resSandRatioEl.innerText = (sandRatio * 100).toFixed(1);
        
        const resGravillaEl = document.getElementById("resGravilla");
        if (resGravillaEl) resGravillaEl.innerText = gravillaWetWeight.toFixed(1);
        const resGravillaRatioEl = document.getElementById("resGravillaRatio");
        if (resGravillaRatioEl) resGravillaRatioEl.innerText = (gravillaRatio * 100).toFixed(1);
        
        const resGravaEl = document.getElementById("resGrava");
        if (resGravaEl) resGravaEl.innerText = gravaWetWeight.toFixed(1);
        const resGravaRatioEl = document.getElementById("resGravaRatio");
        if (resGravaRatioEl) resGravaRatioEl.innerText = (gravaRatio * 100).toFixed(1);
        
        const resGrava2El = document.getElementById("resGrava2");
        if (resGrava2El) resGrava2El.innerText = grava2WetWeight.toFixed(1);
        const resGrava2RatioEl = document.getElementById("resGrava2Ratio");
        if (resGrava2RatioEl) resGrava2RatioEl.innerText = (grava2Ratio * 100).toFixed(1);
        
        const gravaCard = document.querySelector(".item-grava");
        const grava2Card = document.querySelector(".item-grava2");
        const gravillaCardLabel = document.querySelector(".item-gravilla .card-label");
        
        if (numAggregates === 4) {
            if (grava2Card) grava2Card.style.display = "flex";
            if (gravaCard) {
                gravaCard.style.display = "flex";
                gravaCard.querySelector(".card-label").innerText = "Piedra 1";
            }
            if (gravillaCardLabel) gravillaCardLabel.innerText = "Gravilla";
        } else if (numAggregates === 3) {
            if (grava2Card) grava2Card.style.display = "none";
            if (gravaCard) {
                gravaCard.style.display = "flex";
                gravaCard.querySelector(".card-label").innerText = "Piedra";
            }
            if (gravillaCardLabel) gravillaCardLabel.innerText = "Gravilla";
        } else {
            if (grava2Card) grava2Card.style.display = "none";
            if (gravaCard) gravaCard.style.display = "none";
            if (gravillaCardLabel) gravillaCardLabel.innerText = "Piedra";
        }
        
        const addResultsGrid = document.getElementById("additivesResultsGrid");
        if (addResultsGrid) {
            clearDomNode(addResultsGrid);
            admixtureRecipes.forEach(rec => {
                const card = aridosEl("div", { className: "additive-res-card" }, [
                    aridosEl("div", { className: "add-name", text: String(rec.name ?? "") }),
                    aridosEl("div", { style: { textAlign: "right" } }, [
                        aridosEl("div", { className: "add-val-ml" }, [
                            document.createTextNode(`${(rec.volume * 1000).toFixed(0)} `),
                            aridosEl("span", { style: { fontSize: "0.75rem" }, text: "ml" })
                        ]),
                        aridosEl("div", { className: "add-val-g", text: `${(rec.weight * 1000).toFixed(0)} g` })
                    ])
                ]);
                addResultsGrid.appendChild(card);
            });
        }
        
        const vs_cement = ((cementBaseM3 * volM3) / densCement) * coefCement;
        const vs_air = volM3 * (airPct / 100);
        const vs_water = (waterTargetM3 * volM3) / 1000;
        
        let vs_admixture_total = 0;
        admixtureRecipes.forEach(rec => {
            vs_admixture_total += rec.volume;
        });
        
        const vs_aggregates = Math.max(0, volM3 - vs_cement - vs_water - vs_admixture_total - vs_air);
        const g_frac = vs_aggregates / volM3;
        const vw_frac = vs_water / volM3;
        const va_frac = airPct / 100;
        const mpt = data.mpt;
        const mfp = data.mfp;
        
        document.getElementById("resLarrardMPT").innerText = mpt.toFixed(3);
        document.getElementById("resLarrardMFP").innerText = mfp.toFixed(1);
        
        document.getElementById("resSlump").innerText = slumpPred.toFixed(1);
        document.getElementById("resMF").innerText = combinedFM.toFixed(2);
        
        let sumSieveDiffs = 0;
        const isUneDeviations = (validSieveStd === "UNE" || validSieveStd === "ISO" || activeNorma === "CODE_21_UNE");
        const deviationSieves = isUneDeviations
            ? [31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125]
            : [37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];
        for (let i = 0; i < SIEVE_SIZES.length; i++) {
            const size = SIEVE_SIZES[i];
            let ideal_compare = bolomeyIdealPassing[i];
            if (designMethod === "fuller") ideal_compare = fullerIdealPassing[i];
            else if (designMethod === "delapena") ideal_compare = delapenaIdealPassing[i];
            
            const diff = Math.abs(combinedSievePassing[i] - ideal_compare);
            if (deviationSieves.some(ds => Math.abs(ds - size) < 0.02)) {
                sumSieveDiffs += diff;
            }
        }
        document.getElementById("resTotalDiff").innerText = sumSieveDiffs.toFixed(1);
        
        const consistencyBadge = document.getElementById("resConsistencyBadge");
        const slumpPin = document.getElementById("slumpPin");
        let consistencyClass = "badge-success";
        let consistencyText = "Plástica";
        
        let pinPos = (slumpPred / 20) * 100;
        if (pinPos < 0) pinPos = 0;
        if (pinPos > 100) pinPos = 100;
        slumpPin.style.left = `${pinPos}%`;
        
        if (slumpPred < 3.0) {
            consistencyText = "Seca";
            consistencyClass = "badge-error";
        } else if (slumpPred >= 3.0 && slumpPred < 6.0) {
            consistencyText = "Plástica";
            consistencyClass = "badge-success";
        } else if (slumpPred >= 6.0 && slumpPred < 10.0) {
            consistencyText = "Blanda";
            consistencyClass = "badge-success";
        } else if (slumpPred >= 10.0 && slumpPred <= 15.0) {
            consistencyText = "Fluida";
            consistencyClass = "badge-success";
        } else {
            consistencyText = "Líquida";
            consistencyClass = "badge-error";
        }
        consistencyBadge.innerText = consistencyText;
        consistencyBadge.className = `badge ${consistencyClass}`;
        
        hideServerErrorOverlay();
        const manualAlertsDiv = document.getElementById("manualDesignAlerts");
        if (manualAlertsDiv) {
            clearDomNode(manualAlertsDiv);
            manualAlertsDiv.style.display = "none";
            
            const alerts = [];
            const elemSelectEl = document.getElementById("selectStructuralElement");
            const elemValForAlert = elemSelectEl?.value || "";
            const elemSettingsForAlert = ELEMENT_SETTINGS[elemValForAlert];
            const compatLbl = document.getElementById("lblMaxSieveCompat");
            const maxSieveInputEl = document.getElementById("inputMaxSieveSize");
            if (elemValForAlert && elemValForAlert !== "personalizado" && elemSettingsForAlert && elemSettingsForAlert.maxSieve) {
                const elemMaxAdm = elemSettingsForAlert.maxSieve;
                const elemLabel = elemSelectEl.selectedOptions?.[0]?.textContent || elemValForAlert;
                if (maxSieveSizeD > elemMaxAdm + 0.1) {
                    alerts.push({
                        type: "error",
                        parts: [
                            document.createTextNode("🚨 "),
                            aridosEl("strong", { text: `Tamaño Máximo Incompatible (${maxSieveSizeD} mm > ${elemMaxAdm} mm):` }),
                            document.createTextNode(` Tus áridos activos tienen un Tamaño Máx. D de ${maxSieveSizeD} mm, superior al límite recomendado de ${elemMaxAdm} mm para `),
                            aridosEl("em", { text: elemLabel }),
                            document.createTextNode(" (riesgo de atoramiento entre armaduras y nidos de abeja). Elegí un lote de piedra más chica en Laboratorio de Hormigón.")
                        ]
                    });
                    if (compatLbl) {
                        compatLbl.innerText = `⚠️ Supera máx. admisible (${elemMaxAdm} mm)`;
                        compatLbl.style.color = "var(--error)";
                    }
                    if (maxSieveInputEl) maxSieveInputEl.style.borderColor = "var(--error)";
                } else {
                    if (compatLbl) {
                        compatLbl.innerText = `✔️ Compatible (máx. elem.: ${elemMaxAdm} mm)`;
                        compatLbl.style.color = "var(--accent)";
                    }
                    if (maxSieveInputEl) maxSieveInputEl.style.borderColor = "";
                }
            } else {
                if (compatLbl) {
                    compatLbl.innerText = "Calculado automáticamente de tus lotes";
                    compatLbl.style.color = "var(--text-muted)";
                }
                if (maxSieveInputEl) maxSieveInputEl.style.borderColor = "";
            }

            const normEnvAlert = getActiveNormativeEnvelope();
            const normLabelAlert = normEnvAlert.norma === "CODE_21_UNE" ? "CódE-21 / UNE" : "CIRSOC 200-24 / 201-25";
            const minReqCement = normEnvAlert.norma === "CODE_21_UNE"
                ? Math.max(250, normEnvAlert.minCement || 250)
                : Math.max(normEnvAlert.tipoHormigon === "simple" ? 220 : 280, normEnvAlert.minCement || 280);
            const targetFcForAlert = parseNumInput(document.getElementById("inputTargetStrength")?.value, 25);
            const isPersMode = (document.getElementById("selectStructuralElement")?.value === "personalizado");
            if (cementBaseM3 < minReqCement && (normEnvAlert.norma === "CODE_21_UNE" || targetFcForAlert >= 10)) {
                alerts.push({
                    type: isPersMode ? "warning" : "error",
                    parts: [
                        document.createTextNode("⚠️ "),
                        aridosEl("strong", { text: `Contenido de Cemento < ${minReqCement} kg/m³ (${normLabelAlert}):` }),
                        document.createTextNode(` ${Math.round(cementBaseM3)} kg/m³ es menor al mínimo reglamentario para ${normEnvAlert.clases.join("+")} (${minReqCement} kg/m³). ${isPersMode ? "Permitido en modo Personalizado, pero evaluar durabilidad y cohesión." : "Riesgo de baja durabilidad y segregación."}`)
                    ]
                });
            }
            const additionsKgAlert = (additives || []).reduce((acc, add) => {
                const spec = PREDEFINED_ADDITIVES[add.typeKey];
                const isAdd = spec?.type === "fume" || spec?.type === "addition";
                return acc + (isAdd ? cementBaseM3 * ((Number(add.dosage) || 0) / 100) : 0);
            }, 0);
            const totalCementitiousAlert = cementBaseM3 + additionsKgAlert;
            if (normEnvAlert.norma === "CIRSOC_201" && totalCementitiousAlert > 465) {
                alerts.push({
                    type: "warning",
                    parts: [
                        document.createTextNode("🌡️ "),
                        aridosEl("strong", { text: "Riesgo de Fisuración Térmica > 465 kg/m³ (CIRSOC 200-24 art. 2.1.5):" }),
                        document.createTextNode(` El material cementicio total (${Math.round(totalCementitiousAlert)} kg/m³) supera el límite de 465 kg/m³; evaluar refrigeración, adiciones o reducción de calor de hidratación.`)
                    ]
                });
            }
            if (normEnvAlert.norma === "CODE_21_UNE" && cementBaseM3 > 500) {
                alerts.push({
                    type: "warning",
                    parts: [
                        document.createTextNode("⚠️ "),
                        aridosEl("strong", { text: "Techo de Cemento > 500 kg/m³ (CódE-21):" }),
                        document.createTextNode(` ${Math.round(cementBaseM3)} kg/m³ supera el máximo orientativo de 500 kg/m³; vigilar calor de hidratación y retracción.`)
                    ]
                });
            }
            
            const cementCategory = document.getElementById("selectCementCategory").value;
            const K = (window.CEMENT_K && window.CEMENT_K[cementCategory]) || 96;
            const fce = targetFcForAlert;
            const fcm_calc = fce + 6.6;
            const airPctAlert = parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5);
            const airCorrAlert = Math.max(0.40, 1 - 0.05 * Math.max(0, airPctAlert - 1.5));
            const maxSafeWC = Math.max(0.30, Math.min(0.85, Math.log(K / (fcm_calc / (1.20 * airCorrAlert))) / Math.log(8.5)));
            
            if (effectiveWC > maxSafeWC + 0.02) {
                alerts.push({
                    type: "error",
                    parts: [
                        document.createTextNode("❌ "),
                        aridosEl("strong", { text: "Relación A/C Excesiva:" }),
                        document.createTextNode(` La relación a/c de ${Number(effectiveWC).toFixed(2)} es muy alta para garantizar una resistencia de ${fce} MPa. Se sugiere reducirla a ${maxSafeWC.toFixed(2)} o aumentar el cemento.`)
                    ]
                });
            }
            
            const requiredCementForWC = waterTargetM3 / effectiveWC;
            if (cementBaseM3 < requiredCementForWC - 15) {
                alerts.push({
                    type: "warning",
                    parts: [
                        document.createTextNode("⚠️ "),
                        aridosEl("strong", { text: "Pasta Insuficiente:" }),
                        document.createTextNode(` Con una relación a/c de ${Number(effectiveWC).toFixed(2)} y agua de ${waterTargetM3.toFixed(0)} L, se requieren teóricamente ${Math.round(requiredCementForWC)} kg/m³ de cemento. Tu valor de ${Math.round(cementBaseM3)} kg/m³ es insuficiente.`)
                    ]
                });
            }
            
            if (parseNumInput(document.getElementById("inputCustomWC").value, 0.45) > normEnvAlert.maxWC + 0.005) {
                alerts.push({
                    type: "info",
                    parts: [
                        document.createTextNode("ℹ️ "),
                        aridosEl("strong", { text: `Límite de Exposición (${normLabelAlert}):` }),
                        document.createTextNode(` Relación A/C limitada a ${normEnvAlert.maxWC.toFixed(2)} por clase ambiental ${normEnvAlert.clases.join("+")}.`)
                    ]
                });
            }

            if (Array.isArray(backendWarnings) && backendWarnings.length > 0) {
                backendWarnings.forEach(wMsg => {
                    const txt = String(wMsg || "").trim();
                    if (!txt) return;
                    const lowerTxt = txt.toLowerCase();
                    if (lowerTxt.includes("relación a/c ajustada") || lowerTxt.includes("supera el máximo normativo")) return;
                    alerts.push({
                        type: "warning",
                        parts: [
                            document.createTextNode("⚠️ "),
                            aridosEl("strong", { text: "Validación Normativa:" }),
                            document.createTextNode(` ${txt}`)
                        ]
                    });
                });
            }
            
            if (alerts.length > 0) {
                manualAlertsDiv.style.display = "block";
                alerts.forEach(item => {
                    const alertCard = aridosEl("div", { className: `alert-card alert-${item.type}` }, item.parts);
                    manualAlertsDiv.appendChild(alertCard);
                });
            }
        }
        
        // Particionar chart + persistencia en macrotasks separados para evitar Long Task en CPU 4×
        setTimeout(() => {
            if (requestSeq !== latestDosificarSeq) return;
            updateChart(combinedSievePassing, sandPassing, gravillaPassing, gravaPassing, lastCalculatedPassingGrava2, fullerIdealPassing, bolomeyIdealPassing, delapenaIdealPassing);
            updateCounterUI();
        }, 0);

        setTimeout(() => {
            if (requestSeq !== latestDosificarSeq) return;
            if (typeof isRestoringHistory !== "undefined" && !isRestoringHistory) {
                saveHistoryState("config");
                saveHistoryState("additives");
                saveHistoryState("lab");
                updateHistoryButtonsUI();
            }
            saveActiveDraft();

            // Update active mix name and active aggregate lots badge in Producción
            const activeMixNameDisplay = document.getElementById("activeMixNameDisplay");
            if (activeMixNameDisplay) {
                activeMixNameDisplay.innerText = activeSharedMixName || `Dosificación Estándar: ${concreteClass}`;
            }
            if (typeof updateProdActiveLotsBadge === "function") {
                updateProdActiveLotsBadge();
            }

            if (typeof window.getHormigonActiveMixSnapshot === "function") {
                window.dispatchEvent(new CustomEvent("hormigon:dosificacion-actualizada", {
                    detail: window.getHormigonActiveMixSnapshot()
                }));
            }
        }, 0);
    } catch (err) {
        console.error("Error de comunicaciÃ³n con el servidor:", err);
        hideServerErrorOverlay();
    }
}


let lastSieveChartArgs = null;
let sieveChartObserverAttached = false;

function updateChart(combined, sand, gravilla, grava, grava2, fullerIdeal, bolomeyIdeal, delapenaIdeal) {
    lastSieveChartArgs = [combined, sand, gravilla, grava, grava2, fullerIdeal, bolomeyIdeal, delapenaIdeal];
    const canvas = document.getElementById("sieveChart");
    if (!canvas) return;

    const isLightMode = document.documentElement.classList.contains("light-mode");
    const chartTextColor = isLightMode ? "#0f172a" : "#f8fafc";
    const chartMutedColor = isLightMode ? "#334155" : "#94a3b8";
    const chartGridColor = isLightMode ? "rgba(0, 0, 0, 0.12)" : "rgba(255, 255, 255, 0.05)";

    // Dynamic Chart Title Update
    const chartTitleText = document.getElementById("chartTitleText");
    const designMethod = document.getElementById("selectDesignMethod").value;
    if (chartTitleText) {
        chartTitleText.innerText = getHormigonChartTitle(designMethod, currentChartMode);
    }

    // Add toggle button to header if it doesn't exist
    let toggleBtn = document.getElementById("chartModeToggle");
    if (!toggleBtn) {
        const triggerDiv = document.querySelector(".panel-chart .panel-header");
        toggleBtn = document.createElement("button");
        toggleBtn.id = "chartModeToggle";
        toggleBtn.className = "btn btn-secondary btn-xs";
        toggleBtn.style.styleFloat = "right";
        toggleBtn.style.cssFloat = "right";
        toggleBtn.style.marginLeft = "auto";
        triggerDiv.appendChild(toggleBtn);
        
        toggleBtn.addEventListener("click", () => {
            if (currentChartMode === 'sieves') {
                currentChartMode = 'larrard';
            } else {
                currentChartMode = 'sieves';
            }
            if (typeof Chart === "undefined" && window.HormigonLazyInit?.ensureChartJsLoaded) {
                window.HormigonLazyInit.ensureChartJsLoaded().then(() => calculateAndUpdate());
            } else {
                calculateAndUpdate();
            }
        });
    }
    
    // Set button text based on current chart mode
    if (currentChartMode === 'sieves') {
        toggleBtn.innerText = "Ver Compacidad (Larrard)";
    } else {
        toggleBtn.innerText = "Ver Curvas Granulométricas";
    }

    // Carga diferida de Chart.js: solo descarga cuando el canvas se acerca al viewport
    if (typeof Chart === "undefined") {
        if (!sieveChartObserverAttached && window.HormigonLazyInit?.ensureChartJsLoaded) {
            sieveChartObserverAttached = true;
            const loadAndRedraw = () => {
                window.HormigonLazyInit.ensureChartJsLoaded().then((LoadedChart) => {
                    if (LoadedChart && lastSieveChartArgs) {
                        updateChart(...lastSieveChartArgs);
                    }
                });
            };
            if (typeof IntersectionObserver === "function") {
                const io = new IntersectionObserver((entries) => {
                    if (entries.some((e) => e.isIntersecting)) {
                        io.disconnect();
                        loadAndRedraw();
                    }
                }, { rootMargin: "160px" });
                io.observe(canvas);
            } else {
                loadAndRedraw();
            }
        }
        return;
    }

    const ctx = canvas.getContext("2d");

    if (chartInstance) {
        chartInstance.destroy();
    }

    if (currentChartMode === 'sieves') {
        // RENDER SIEVE CURVES CHART
        const numAggregates = document.getElementById("selectNumAggregates") ? parseInt(document.getElementById("selectNumAggregates").value) : 3;
        const datasets = [
            {
                label: "Combinada Real",
                data: [...combined].reverse(),
                borderColor: "#3b82f6",
                backgroundColor: "rgba(59, 130, 246, 0.1)",
                borderWidth: 3,
                tension: 0.15,
                fill: false
            },
            {
                label: "Curva Ideal (Bolomey)",
                data: [...bolomeyIdeal].reverse(),
                borderColor: "#10b981",
                borderDash: [5, 5],
                borderWidth: 2.5,
                tension: 0.1,
                fill: false,
                hidden: (designMethod !== "bolomey")
            },
            {
                label: "Curva Ideal (Fuller)",
                data: [...fullerIdeal].reverse(),
                borderColor: "#ef4444",
                borderDash: [3, 3],
                borderWidth: 2.5,
                tension: 0.1,
                fill: false,
                hidden: (designMethod !== "fuller")
            },
            {
                label: "Curva Ideal (La peña)",
                data: [...delapenaIdeal].reverse(),
                borderColor: "#f59e0b",
                borderDash: [4, 4],
                borderWidth: 2.5,
                tension: 0.1,
                fill: false,
                hidden: (designMethod !== "delapena")
            },
            {
                label: "Arena (Fino)",
                data: [...sand].reverse(),
                borderColor: "#38bdf8",
                borderWidth: 1.5,
                tension: 0.1,
                fill: false,
                hidden: true
            },
            {
                label: numAggregates === 2 ? "Piedra (Grueso)" : "Gravilla",
                data: [...gravilla].reverse(),
                borderColor: "#10b981",
                borderWidth: 1.5,
                tension: 0.1,
                fill: false,
                hidden: true
            }
        ];

        if (numAggregates === 3) {
            datasets.push({
                label: "Grava",
                data: [...grava].reverse(),
                borderColor: "#f59e0b",
                borderWidth: 1.5,
                tension: 0.1,
                fill: false,
                hidden: true
            });
        } else if (numAggregates === 4) {
            datasets.push({
                label: "Grava 1",
                data: [...grava].reverse(),
                borderColor: "#f59e0b",
                borderWidth: 1.5,
                tension: 0.1,
                fill: false,
                hidden: true
            });
            datasets.push({
                label: "Grava 2",
                data: [...grava2].reverse(),
                borderColor: "#a855f7",
                borderWidth: 1.5,
                tension: 0.1,
                fill: false,
                hidden: true
            });
        }

        const activeSeries = document.getElementById("selectSieveSeries") ? document.getElementById("selectSieveSeries").value : "ASTM";
        const seriesLabelMap = SIEVE_SERIES_LABELS[activeSeries] || SIEVE_SERIES_LABELS["ASTM"];

        const sieveXAxisLabels = SIEVE_SIZES.map(s => {
            const key = seriesLabelMap[s.toString()] ? s.toString() : s.toFixed(1);
            return seriesLabelMap[key] || `${s} mm`;
        }).reverse();

        const chartData = {
            labels: sieveXAxisLabels,
            datasets: datasets
        };

        if (typeof Chart !== "undefined" && typeof Chart.getChart === "function") {
            const existing = Chart.getChart(ctx?.canvas || ctx);
            if (existing) existing.destroy();
        }
        chartInstance = new Chart(ctx, {
            type: "line",
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: { color: chartTextColor, font: { family: 'Inter', size: 10 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `${context.dataset.label}: ${context.raw.toFixed(1)}%`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: chartGridColor },
                        title: { 
                            display: true, 
                            text: getHormigonChartXAxisTitle(), 
                            color: chartMutedColor, 
                            font: { size: 11 } 
                        },
                        ticks: { color: chartMutedColor }
                    },
                    y: {
                        min: 0,
                        max: 100,
                        grid: { color: chartGridColor },
                        title: { display: true, text: '% Pasante Acumulado', color: chartMutedColor, font: { size: 11 } },
                        ticks: { color: chartMutedColor }
                    }
                }
            }
        });

        // Hide advice box if it exists
        const adviceBox = document.getElementById("larrardAdviceBox");
        if (adviceBox) adviceBox.style.display = "none";

    } else {
        // Combine gravilla, grava and grava2 to form stone for Larrard packing analysis
        const stone = [];
        const numAggregates = document.getElementById("selectNumAggregates") ? parseInt(document.getElementById("selectNumAggregates").value) : 3;
        const g_plus_G = gravillaRatio + gravaRatio + (numAggregates === 4 ? grava2Ratio : 0.0);
        const w_g = g_plus_G > 0 ? (gravillaRatio / g_plus_G) : 0.33;
        const w_G = g_plus_G > 0 ? (gravaRatio / g_plus_G) : 0.33;
        const w_G2 = g_plus_G > 0 ? (grava2Ratio / g_plus_G) : 0.34;
        for (let i = 0; i < SIEVE_SIZES.length; i++) {
            if (numAggregates === 4) {
                stone.push(w_g * gravilla[i] + w_G * grava[i] + w_G2 * grava2[i]);
            } else {
                stone.push(w_g * gravilla[i] + w_G * grava[i]);
            }
        }

        // RENDER LARRARD PACKING CURVE CHART
        const packingPoints = lastCalculatedPackingPoints;
        
        const yValues = packingPoints.map(p => p.y);
        const minY = Math.min(...yValues);
        const maxY = Math.max(...yValues);
        const yMinScale = Math.max(0, Math.floor(minY * 20) / 20 - 0.02);
        const yMaxScale = Math.min(1.0, Math.ceil(maxY * 20) / 20 + 0.02);
        
        let maxPacking = 0;
        let bestSandPct = 0;
        packingPoints.forEach(p => {
            if (p.y > maxPacking) {
                maxPacking = p.y;
                bestSandPct = p.x;
            }
        });

        const uiSandPct = Math.round(parseFloat(document.getElementById("resSandRatio").innerText)) || 40;

        const chartData = {
            labels: packingPoints.map(p => `${p.x}%`),
            datasets: [
                {
                    label: "Compacidad de Empaquetamiento (c)",
                    data: packingPoints.map(p => p.y),
                    borderColor: "#8b5cf6",
                    backgroundColor: "rgba(139, 92, 246, 0.1)",
                    borderWidth: 3,
                    tension: 0.2,
                    fill: true
                }
            ]
        };

        if (typeof Chart !== "undefined" && typeof Chart.getChart === "function") {
            const existing = Chart.getChart(ctx?.canvas || ctx);
            if (existing) existing.destroy();
        }
        chartInstance = new Chart(ctx, {
            type: "line",
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: { color: chartTextColor, font: { family: 'Inter', size: 10 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `Compacidad (c): ${context.raw.toFixed(4)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: chartGridColor },
                        title: { display: true, text: 'Porcentaje de Arena en Agregado (%)', color: chartMutedColor, font: { size: 11 } },
                        ticks: { color: chartMutedColor, maxTicksLimit: 11 }
                    },
                    y: {
                        min: yMinScale,
                        max: yMaxScale,
                        grid: { color: chartGridColor },
                        title: { display: true, text: 'Compacidad Teórica (c)', color: chartMutedColor, font: { size: 11 } },
                        ticks: { color: chartMutedColor }
                    }
                }
            }
        });

        // Update/Show Larrard advice box
        let adviceBox = document.getElementById("larrardAdviceBox");
        if (!adviceBox) {
            adviceBox = document.createElement("div");
            adviceBox.id = "larrardAdviceBox";
            adviceBox.style.marginTop = "10px";
            adviceBox.style.padding = "10px";
            adviceBox.style.borderRadius = "6px";
            adviceBox.style.fontSize = "0.8rem";
            adviceBox.style.backgroundColor = "rgba(139, 92, 246, 0.15)";
            adviceBox.style.border = "1px solid rgba(139, 92, 246, 0.3)";
            document.querySelector(".panel-chart .panel-body").appendChild(adviceBox);
        }
        adviceBox.style.display = "block";
        const methodDisplayNames = {
            "bolomey": "Bolomey",
            "fuller": "Fuller",
            "delapena": "La peña",
            "aci": "ACI 211.1",
            "larrard": "Larrard (LPDM)"
        };
        const currentMethodName = methodDisplayNames[designMethod] || "Bolomey";
        adviceBox.innerHTML = `
            <strong>💡 Optimización de Larrard (LPDM):</strong><br>
            • Compacidad Máxima teórica: <strong>${maxPacking.toFixed(4)}</strong> para <strong>${bestSandPct}% Arena</strong>.<br>
            • Tu selección actual (${currentMethodName}): <strong>${uiSandPct}% Arena</strong> (Compacidad: <strong>${packingPoints.find(p => p.x === uiSandPct)?.y.toFixed(4) || 'N/A'}</strong>).
        `;
    }
}

function parseSiteCoordsPair(rawVal) {
    if (window.HormigonSiteLocation && typeof window.HormigonSiteLocation.parseCoordinatesPair === "function") {
        return window.HormigonSiteLocation.parseCoordinatesPair(rawVal);
    }
    const parts = String(rawVal || "").trim().split(",");
    if (parts.length < 2) return null;
    const lat = parseOptionalNum(parts[0]);
    const lon = parseOptionalNum(parts[1]);
    if (lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
}

function _hasValidSiteCoords(loc) {
    if (!loc || typeof loc !== "object") return false;
    if (window.HormigonSiteLocation?.hasValidSiteCoordinates) {
        return Boolean(window.HormigonSiteLocation.hasValidSiteCoordinates(loc));
    }
    return typeof loc.lat === "number" && typeof loc.lon === "number" && Number.isFinite(loc.lat) && Number.isFinite(loc.lon);
}

function updateProduccionLocationSyncBadge(loc) {
    const badge = document.getElementById("prodSiteLocationSyncBadge");
    if (!badge) return;
    if (_hasValidSiteCoords(loc)) {
        const coordsTxt = `${loc.lat.toFixed(4)}, ${loc.lon.toFixed(4)}`;
        const placeName = loc.localidadPais || loc.referenciaSitio || loc.label || "";
        const originTxt = loc.inSitu ? " · Elaboración in situ (A4 = 0,00)" : "";
        badge.textContent = placeName
            ? `${placeName} (${coordsTxt})${originTxt}`
            : `${coordsTxt} · Sincronizada con Proyecto y Obra${originTxt}`;
    } else {
        badge.textContent = loc?.localidadPais
            ? `${loc.localidadPais} · Sin coordenadas fijadas`
            : "Sin ubicación fijada · Definila en Proyecto y Obra";
    }
}

function syncSharedSiteLocationFromProduccion(lat, lon) {
    if (!window.HormigonSiteLocation || typeof window.HormigonSiteLocation.setSiteLocation !== "function") return;
    const saved = window.HormigonSiteLocation.setSiteLocation({ lat, lon }, { source: "produccion" });
    if (saved) updateProduccionLocationSyncBadge(saved);
}

function showProduccionWeatherPendingHint(messageText) {
    const detailsDiv = document.getElementById("curingWeatherInfo");
    if (!detailsDiv) return;
    clearDomNode(detailsDiv);
    detailsDiv.appendChild(aridosEl("div", {
        style: { fontStyle: "italic", opacity: "0.8", textAlign: "center", padding: "32px 12px" },
        text: messageText
    }));
}

function setProduccionWorkMode(mode) {
    const nextMode = mode === "curing" ? "curing" : "pilot";
    const secPilot = document.getElementById("prodSectionPilotLab");
    const secCuring = document.getElementById("prodSectionSiteCuring");
    const btnPilot = document.getElementById("btnProdModePilot");
    const btnCuring = document.getElementById("btnProdModeSiteCuring");

    if (secPilot) secPilot.style.display = nextMode === "pilot" ? "flex" : "none";
    if (secCuring) secCuring.style.display = nextMode === "curing" ? "block" : "none";
    if (btnPilot) {
        btnPilot.classList.toggle("active", nextMode === "pilot");
        btnPilot.setAttribute("aria-selected", nextMode === "pilot" ? "true" : "false");
    }
    if (btnCuring) {
        btnCuring.classList.toggle("active", nextMode === "curing");
        btnCuring.setAttribute("aria-selected", nextMode === "curing" ? "true" : "false");
    }

    if (nextMode === "curing") {
        // Sincroniza coordenadas desde el contexto unificado SIN consultar clima automáticamente
        if (window.HormigonSiteLocation && typeof window.HormigonSiteLocation.getSiteLocation === "function") {
            const loc = window.HormigonSiteLocation.getSiteLocation();
            const coordsEl = document.getElementById("inputGpsCoords");
            if (coordsEl) {
                coordsEl.value = _hasValidSiteCoords(loc)
                    ? `${loc.lat.toFixed(6)}, ${loc.lon.toFixed(6)}`
                    : "";
            }
            updateProduccionLocationSyncBadge(loc);
        }
        setTimeout(() => {
            if (typeof initOrUpdateMap === "function") initOrUpdateMap();
            if (typeof curingMapInstance !== "undefined" && curingMapInstance) {
                curingMapInstance.invalidateSize();
            }
        }, 120);
    }
}
window.setProduccionWorkMode = setProduccionWorkMode;

let __produccionModeInitDone = false;
let curingPlantMarkerInstance = null;
let curingRoutePolyline = null;
let prodMapClickMode = "obra";

function setProdMapClickMode(mode) {
    prodMapClickMode = mode === "planta" ? "planta" : "obra";
    const btnObra = document.getElementById("btnProdMapClickObra");
    const btnPlanta = document.getElementById("btnProdMapClickPlanta");
    if (btnObra) btnObra.classList.toggle("active", prodMapClickMode === "obra");
    if (btnPlanta) btnPlanta.classList.toggle("active", prodMapClickMode === "planta");
}

function showProdAutoNormNotice(text) {
    const el = document.getElementById("prodAutoNormNotice");
    if (!el) return;
    if (!text) {
        el.style.display = "none";
        el.textContent = "";
        return;
    }
    el.textContent = text;
    el.style.display = "block";
}

async function detectAndApplyNormFromSite(lat, lon) {
    try {
        const resp = await fetch("/api/suelos/detectar-norma", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ lat: Number(lat), lon: Number(lon) })
        });
        const body = await resp.json().catch(() => null);
        const det = resp.ok && body?.ok ? body.data : null;
        if (!det || !det.normaSugerida) return;
        const code = det.normaSugerida;
        if (window.HormigonProjectConfig && typeof window.HormigonProjectConfig.updateProjectConfig === "function") {
            window.HormigonProjectConfig.updateProjectConfig({
                defaultStandard: code,
                resetTabOverrides: true,
                location: {
                    country: det.country || "",
                    region: det.region || "",
                    countryCode: det.countryCode || "",
                    source: "site_location"
                }
            });
        }
        const place = [det.country, det.region].filter(Boolean).join(" · ");
        showProdAutoNormNotice(
            `Normativa ajustada según ubicación de obra (${code}${place ? ` · ${place}` : ""}). Podés cambiarla en cualquier momento desde la barra superior.`
        );
    } catch {
        // Silencioso: no bloquear flujo si falla el reverse geocoding
    }
}

function renderProdRouteSummary(route) {
    const box = document.getElementById("prodRouteSummaryCard");
    if (!box) return;
    clearDomNode(box);
    const loc = window.HormigonSiteLocation?.getSiteLocation?.();
    const isInSitu = Boolean(loc?.inSitu || route?.method === "in_situ");
    if (!route && !isInSitu) {
        box.style.display = "none";
        return;
    }
    box.style.display = "flex";
    const effRoute = isInSitu
        ? { distanceKm: 0, roundTripKm: 0, durationMin: 0, gwpA4KgCo2M3: 0, mixerCapacityM3: 8, method: "in_situ", transitAlertLevel: "ok", warnings: [] }
        : route;
    const isSameSite = effRoute.method === "same_site";
    const alertCls =
        effRoute.transitAlertLevel === "critical"
            ? "warn-critical"
            : effRoute.transitAlertLevel === "warning"
                ? "warn-amber"
                : "ok";
    const methodBadge = isInSitu
        ? "Elaboración in situ (en obra)"
        : isSameSite
            ? "Misma ubicación (< 50 m)"
            : effRoute.method === "osrm"
                ? "Ruta vial (OSRM)"
                : "Estimación aprox.";

    const applyBtn = aridosEl("button", {
        type: "button",
        id: "btnProdApplyTransitTime",
        className: "btn btn-secondary btn-xs",
        style: { fontSize: "0.72rem", padding: "4px 9px", cursor: "pointer", alignSelf: "flex-start" },
        text: `Aplicar ${Math.round(Number(effRoute.durationMin) || 0)} min como tiempo de tránsito sugerido`
    });
    applyBtn.addEventListener("click", () => {
        const mins = String(Math.max(0, Math.round(Number(effRoute.durationMin) || 0)));
        const t1El = document.getElementById("inputTimeElapsed");
        const dischEl = document.getElementById("inputFreshDischargeTime");
        const optTrEl = document.getElementById("optInputTransit");
        if (t1El) t1El.value = mins;
        if (dischEl) dischEl.value = mins;
        if (optTrEl) optTrEl.value = mins;
        showToast(`Tiempo de tránsito sugerido aplicado (${mins} min, editable en cualquier momento).`, "info");
    });

    box.appendChild(aridosEl("div", { className: "route-summary-metrics" }, [
        aridosEl("div", { className: "route-metric-item" }, [
            aridosEl("span", { className: "route-metric-lbl", text: "Distancia" }),
            aridosEl("strong", { text: `${Number(effRoute.distanceKm).toFixed(1).replace(".", ",")} km` }),
            aridosEl("span", { className: "route-metric-sub", text: isInSitu ? "En la misma obra" : `Ida y vuelta: ${Number(effRoute.roundTripKm).toFixed(1).replace(".", ",")} km` })
        ]),
        aridosEl("div", { className: `route-metric-item route-metric-${alertCls}` }, [
            aridosEl("span", { className: "route-metric-lbl", text: "Viaje estimado" }),
            aridosEl("strong", { text: `${Math.round(Number(effRoute.durationMin))} min` }),
            aridosEl("span", {
                className: "route-metric-sub",
                text: isInSitu || isSameSite
                    ? "Sin trayecto vial"
                    : effRoute.transitAlertLevel === "critical"
                        ? "Supera 90 min"
                        : effRoute.transitAlertLevel === "warning"
                            ? "Cerca de 90 min"
                            : "Dentro de 60 min"
            })
        ]),
        aridosEl("div", { className: "route-metric-item" }, [
            aridosEl("span", { className: "route-metric-lbl", text: "Etapa A4 (mixer)" }),
            aridosEl("strong", { text: `${Number(effRoute.gwpA4KgCo2M3) > 0 ? "+" : ""}${Number(effRoute.gwpA4KgCo2M3).toFixed(2).replace(".", ",")} kg CO₂/m³` }),
            aridosEl("span", { className: "route-metric-sub", text: isInSitu ? methodBadge : `${methodBadge} · ${Number(effRoute.mixerCapacityM3).toFixed(1).replace(".", ",")} m³` })
        ])
    ]));

    if (Array.isArray(effRoute.warnings) && effRoute.warnings.length > 0) {
        box.appendChild(aridosEl("div", { className: "route-summary-warn", text: effRoute.warnings.join(" ") }));
    }
    box.appendChild(applyBtn);
}

function updateCuringPlantAndRouteOnMap(loc) {
    if (!curingMapInstance || typeof L === "undefined") return;
    const plant = loc?.inSitu ? null : (loc?.plant || null);
    const route = loc?.inSitu ? null : (loc?.route || null);

    if (plant) {
        if (!curingPlantMarkerInstance) {
            const opts = { draggable: true };
            if (typeof L.divIcon === "function") {
                opts.icon = L.divIcon({
                    className: "plant-map-marker",
                    html: "",
                    iconSize: [28, 28],
                    iconAnchor: [14, 14]
                });
            }
            curingPlantMarkerInstance = L.marker([plant.lat, plant.lon], opts).addTo(curingMapInstance);
            const markerEl = curingPlantMarkerInstance.getElement?.();
            if (markerEl && markerEl.classList?.contains("plant-map-marker")) {
                markerEl.textContent = "🏭";
            }
            curingPlantMarkerInstance.bindTooltip("Planta de Hormigón (arrastrá para mover)");
            curingPlantMarkerInstance.on("dragend", () => {
                const pos = curingPlantMarkerInstance.getLatLng();
                const el = document.getElementById("inputProdPlantCoords");
                if (el) el.value = `${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}`;
                calcProdPlantRoute(pos.lat, pos.lng);
            });
        } else {
            curingPlantMarkerInstance.setLatLng([plant.lat, plant.lon]);
        }
    } else if (curingPlantMarkerInstance) {
        curingMapInstance.removeLayer(curingPlantMarkerInstance);
        curingPlantMarkerInstance = null;
    }

    if (route && Array.isArray(route.geometry) && route.geometry.length >= 2) {
        const styleOpts = {
            color: route.method === "osrm" ? "#f59e0b" : "#94a3b8",
            weight: 3.5,
            opacity: 0.9,
            dashArray: route.method === "osrm" ? null : "6 6"
        };
        if (!curingRoutePolyline) {
            curingRoutePolyline = L.polyline(route.geometry, styleOpts).addTo(curingMapInstance);
        } else {
            curingRoutePolyline.setLatLngs(route.geometry);
            curingRoutePolyline.setStyle(styleOpts);
        }
    } else if (curingRoutePolyline) {
        curingMapInstance.removeLayer(curingRoutePolyline);
        curingRoutePolyline = null;
    }
}

async function calcProdPlantRoute(plantaLat, plantaLon) {
    if (!window.HormigonSiteLocation) return;
    const curLoc = window.HormigonSiteLocation.getSiteLocation?.();
    if (curLoc?.inSitu) return;
    const capRaw = parseOptionalNum(document.getElementById("inputProdMixerCap")?.value);
    const mixerCapacityM3 = capRaw !== null && capRaw >= 1 && capRaw <= 20 ? capRaw : 8.0;
    const capEl = document.getElementById("inputProdMixerCap");
    if (capEl) capEl.value = String(mixerCapacityM3).replace(".", ",");

    const saved = window.HormigonSiteLocation.setPlantLocation(
        { lat: plantaLat, lon: plantaLon },
        { source: "produccion" }
    );
    if (!saved) {
        showToast("Coordenadas de planta inválidas.", "warning");
        return;
    }
    const clearBtn = document.getElementById("btnProdClearPlant");
    if (clearBtn) clearBtn.style.display = "inline-flex";

    // Guardia Haversine < 50 m: no disparar OSRM
    const distKm = window.HormigonSiteLocation.haversineKm?.(saved.lat, saved.lon, saved.plant.lat, saved.plant.lon);
    if (typeof distKm === "number" && distKm < 0.05) {
        const sameRoute = window.HormigonSiteLocation.buildSameSiteRoute?.(mixerCapacityM3) || {
            distanceKm: 0, roundTripKm: 0, durationMin: 0, gwpA4KgCo2M3: 0, mixerCapacityM3, method: "same_site", transitAlertLevel: "ok", geometry: [], warnings: ["La planta y la obra están a menos de 50 m en línea recta. Se fijó 0,0 km y Etapa A4 = 0,00 kg CO₂/m³."]
        };
        const updatedSame = window.HormigonSiteLocation.setPlantRoute(sameRoute, { source: "produccion" });
        renderProdRouteSummary(updatedSame?.route || null);
        updateCuringPlantAndRouteOnMap(updatedSame);
        return;
    }

    const btn = document.getElementById("btnProdCalcRoute");
    if (btn) { btn.disabled = true; btn.textContent = "Calculando..."; }

    try {
        const resp = await fetch("/api/suelos/trayecto-planta", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
                obraLat: saved.lat,
                obraLon: saved.lon,
                plantaLat: saved.plant.lat,
                plantaLon: saved.plant.lon,
                mixerCapacityM3,
                inSitu: false
            })
        });
        const body = await resp.json().catch(() => null);
        if (resp.ok && body?.ok && body.data) {
            const updated = window.HormigonSiteLocation.setPlantRoute(
                { ...body.data, warnings: body.warnings || [] },
                { source: "produccion" }
            );
            renderProdRouteSummary(updated?.route || null);
            updateCuringPlantAndRouteOnMap(updated);
        } else {
            showToast((body?.errors && body.errors[0]) || "No se pudo calcular el trayecto planta → obra.", "warning");
        }
    } catch {
        showToast("Error de conexión al calcular trayecto.", "warning");
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Calcular Trayecto"; }
    }
}

function syncProdPlantUi(loc) {
    const pInp = document.getElementById("inputProdPlantCoords");
    const capInp = document.getElementById("inputProdMixerCap");
    const clearBtn = document.getElementById("btnProdClearPlant");
    const calcBtn = document.getElementById("btnProdCalcRoute");
    const btnModePlanta = document.getElementById("btnProdMapClickPlanta");
    const isInSitu = Boolean(loc?.inSitu);

    if (pInp) pInp.disabled = isInSitu;
    if (capInp) capInp.disabled = isInSitu;
    if (calcBtn) calcBtn.disabled = isInSitu;
    if (btnModePlanta) {
        btnModePlanta.disabled = isInSitu;
        btnModePlanta.style.display = isInSitu ? "none" : "inline-flex";
    }
    if (isInSitu && prodMapClickMode === "planta") {
        setProdMapClickMode("obra");
    }

    if (!isInSitu && loc?.plant) {
        if (pInp && document.activeElement !== pInp) {
            pInp.value = `${Number(loc.plant.lat).toFixed(6)}, ${Number(loc.plant.lon).toFixed(6)}`;
        }
        if (clearBtn) clearBtn.style.display = "inline-flex";
    } else {
        if (pInp && document.activeElement !== pInp) pInp.value = "";
        if (clearBtn) clearBtn.style.display = "none";
    }
    if (loc?.route && capInp && document.activeElement !== capInp) {
        capInp.value = String(loc.route.mixerCapacityM3).replace(".", ",");
    }
    renderProdRouteSummary(isInSitu ? null : (loc?.route || null));
    updateCuringPlantAndRouteOnMap(loc);
}

function initProduccionModeAndLocation() {
    if (__produccionModeInitDone) return;
    __produccionModeInitDone = true;

    const btnPilot = document.getElementById("btnProdModePilot");
    const btnCuring = document.getElementById("btnProdModeSiteCuring");
    if (btnPilot) btnPilot.addEventListener("click", () => setProduccionWorkMode("pilot"));
    if (btnCuring) btnCuring.addEventListener("click", () => setProduccionWorkMode("curing"));

    document.getElementById("btnProdMapClickObra")?.addEventListener("click", () => setProdMapClickMode("obra"));
    document.getElementById("btnProdMapClickPlanta")?.addEventListener("click", () => setProdMapClickMode("planta"));

    document.getElementById("btnProdCalcRoute")?.addEventListener("click", () => {
        const parsed = parseSiteCoordsPair(document.getElementById("inputProdPlantCoords")?.value || "");
        if (!parsed) {
            showToast("Ingresá coordenadas válidas para la planta o usá «Clic marca Planta» en el mapa.", "warning");
            return;
        }
        calcProdPlantRoute(parsed.lat, parsed.lon);
    });

    document.getElementById("btnProdClearPlant")?.addEventListener("click", () => {
        if (!window.HormigonSiteLocation) return;
        const cleared = window.HormigonSiteLocation.clearPlantLocation({ source: "produccion" });
        syncProdPlantUi(cleared);
        showToast("Planta quitada. Carbono vuelve solo a A1–A3.", "info");
    });

    if (window.HormigonSiteLocation) {
        const loc = window.HormigonSiteLocation.getSiteLocation();
        const coordsEl = document.getElementById("inputGpsCoords");
        if (coordsEl) {
            coordsEl.value = _hasValidSiteCoords(loc)
                ? `${loc.lat.toFixed(6)}, ${loc.lon.toFixed(6)}`
                : "";
        }
        updateProduccionLocationSyncBadge(loc);
        syncProdPlantUi(loc);

        window.HormigonSiteLocation.subscribeSiteLocation(({ location, source }) => {
            if (source === "produccion") return;
            const inputEl = document.getElementById("inputGpsCoords");
            const hasC = _hasValidSiteCoords(location);
            if (inputEl) {
                inputEl.value = hasC
                    ? `${location.lat.toFixed(6)}, ${location.lon.toFixed(6)}`
                    : "";
            }
            updateProduccionLocationSyncBadge(location);
            syncProdPlantUi(location);
            if (curingMapInstance) {
                if (hasC) {
                    if (!curingMarkerInstance && typeof L !== "undefined") {
                        curingMarkerInstance = L.marker([location.lat, location.lon], { draggable: true }).addTo(curingMapInstance);
                    } else if (curingMarkerInstance) {
                        curingMarkerInstance.setLatLng([location.lat, location.lon]);
                    }
                    curingMapInstance.setView([location.lat, location.lon], 15);
                } else if (curingMarkerInstance) {
                    curingMapInstance.removeLayer(curingMarkerInstance);
                    curingMarkerInstance = null;
                    curingMapInstance.setView([-25, -58], 3);
                }
            }
            if (source === "suelos") {
                showProduccionWeatherPendingHint("Ubicación sincronizada desde Proyecto y Obra. Confirmá la Fecha y Hora prevista de colada y pulsá «Confirmar Fecha/Hora y Consultar Clima».");
            }
        });
    }

    setProduccionWorkMode("pilot");
}
window.initProduccionModeAndLocation = initProduccionModeAndLocation;

async function fetchLocalWeatherManual() {
    const btn = document.getElementById("btnGetGpsWeatherManual");
    const spinner = document.getElementById("manualGpsLoadingSpinner");
    const detailsDiv = document.getElementById("curingWeatherInfo");
    const alertsDiv = document.getElementById("curingWeatherAlertsBlock");

    const check = validateForecastDateTimeExplicit({ notify: true });
    if (!check.valid) {
        return;
    }

    const parsed = parseSiteCoordsPair(document.getElementById("inputGpsCoords")?.value || "");
    if (!parsed) {
        showToast("⚠️ Ingresá coordenadas válidas (lat, lon).", "warning");
        return;
    }
    syncSharedSiteLocationFromProduccion(parsed.lat, parsed.lon);
    
    if (btn) btn.disabled = true;
    if (spinner) spinner.classList.remove("hidden");
    if (detailsDiv) {
        clearDomNode(detailsDiv);
        detailsDiv.appendChild(aridosEl("div", {
            style: { fontStyle: "italic", opacity: "0.6", textAlign: "center", padding: "40px 10px" },
            text: "⏳ Consultando clima y pronóstico en la ubicación..."
        }));
    }
    if (alertsDiv) clearDomNode(alertsDiv);
    
    await fetchWeatherForCoordinates(parsed.lat, parsed.lon, false, btn, spinner);
}

async function fetchLocalWeatherAuto() {
    const btn = document.getElementById("btnGetGpsWeatherAuto");
    const spinner = document.getElementById("autoGpsLoadingSpinner");
    const alertsDiv = document.getElementById("curingWeatherAlertsBlock");
    
    if (btn) btn.disabled = true;
    if (spinner) spinner.classList.remove("hidden");
    if (alertsDiv) clearDomNode(alertsDiv);
    
    const finishGpsOnly = (lat, lon, msg) => {
        const coordsEl = document.getElementById("inputGpsCoords");
        if (coordsEl) coordsEl.value = `${Number(lat).toFixed(6)}, ${Number(lon).toFixed(6)}`;
        syncSharedSiteLocationFromProduccion(lat, lon);
        if (curingMapInstance && curingMarkerInstance) {
            curingMarkerInstance.setLatLng([lat, lon]);
            curingMapInstance.setView([lat, lon]);
        }
        showProduccionWeatherPendingHint(msg);
        if (btn) btn.disabled = false;
        if (spinner) spinner.classList.add("hidden");
    };

    if (!navigator.geolocation) {
        console.warn("Geolocation not supported.");
        if (alertsDiv) {
            alertsDiv.appendChild(createAlertCard("warning", "⚠️ Geolocalización no soportada", "Ajustá el marcador en el mapa o pegá las coordenadas manualmente."));
        }
        showProduccionWeatherPendingHint("Geolocalización no disponible. Ajustá el punto en el mapa, confirmá Fecha/Hora y pulsá «Confirmar Fecha/Hora y Consultar Clima».");
        if (btn) btn.disabled = false;
        if (spinner) spinner.classList.add("hidden");
        return;
    }
    
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            finishGpsOnly(
                lat,
                lon,
                "Ubicación GPS actualizada y sincronizada con Suelos. Confirmá la Fecha y Hora prevista de colada y pulsá «Confirmar Fecha/Hora y Consultar Clima»."
            );
        },
        (err) => {
            console.warn("GPS position failed.", err);
            let errMsg = "GPS fallido o sin permisos";
            if (err.code === 1) {
                errMsg = "Permiso de geolocalización denegado";
            } else if (err.code === 3) {
                errMsg = "Tiempo de espera de geolocalización agotado";
            }
            if (alertsDiv) {
                alertsDiv.appendChild(createAlertCard("warning", `⚠️ ${errMsg}`, "Podés mover el marcador en el mapa o editar las coordenadas manualmente."));
            }
            if (btn) btn.disabled = false;
            if (spinner) spinner.classList.add("hidden");
        },
        { timeout: 15000, enableHighAccuracy: false }
    );
}

async function fetchWeatherForCoordinates(lat, lon, isFallback, btnElement, spinnerElement) {
    const btn = btnElement || document.getElementById("btnGetGpsWeatherManual");
    const spinner = spinnerElement || document.getElementById("manualGpsLoadingSpinner");
    const detailsDiv = document.getElementById("curingWeatherInfo");
    const alertsDiv = document.getElementById("curingWeatherAlertsBlock");
    
    try {
        let displayName = `Coordenadas: ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
        let address = {};
        let osmData = {};
        
        try {
            // Fetch location from OSM Nominatim with a 4-second timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4000);
            
            const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
            const osmResponse = await fetch(nominatimUrl, {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'HormigonIA/1.0',
                    'Accept-Language': 'es'
                }
            });
            
            clearTimeout(timeoutId);
            
            if (osmResponse.ok) {
                osmData = await osmResponse.json();
                displayName = osmData.display_name || displayName;
                address = osmData.address || {};
            }
        } catch (err) {
            console.warn("OSM Nominatim reverse geocoding failed or timed out. Bypassing.", err);
        }
        
        // No modificar silenciosamente #selectDesignMethod desde la consulta GPS
        
        // Get selected date and hour, check if it's in the future
        const dateInput = document.getElementById("inputForecastDate");
        const selectedDateVal = dateInput ? dateInput.value : "";
        const timeInput = document.getElementById("inputForecastTime");
        const selectedTimeVal = (timeInput && timeInput.value) ? timeInput.value : "09:00";
        
        const today = new Date();
        const yyyy = today.getFullYear();
        let mm = today.getMonth() + 1;
        let dd = today.getDate();
        if (dd < 10) dd = '0' + dd;
        if (mm < 10) mm = '0' + mm;
        const todayDateStr = `${yyyy}-${mm}-${dd}`;
        
        let selectedDate = new Date();
        if (selectedDateVal) {
            selectedDate = new Date(selectedDateVal + "T00:00:00");
        }
        
        let targetDateStr = selectedDate.toISOString().slice(0, 10);
        
        // Enforce date validation: if selected date is in the past, snap it back to today
        if (targetDateStr < todayDateStr) {
            targetDateStr = todayDateStr;
            selectedDate = new Date(todayDateStr + "T00:00:00");
            if (dateInput) {
                dateInput.value = todayDateStr;
                dateInput.min = todayDateStr;
            }
        }
        
        const isFuture = (targetDateStr !== todayDateStr);

        const normEnv = getActiveNormativeEnvelope();
        const cementCategory = document.getElementById("selectCementCategory")?.value || "CPC40";
        const climaPayload = {
            lat: Number(lat),
            lon: Number(lon),
            date: targetDateStr,
            time: selectedTimeVal,
            norma: normEnv.norma,
            cementCategory,
            exposureClass: normEnv.clases.join("+").slice(0, 40)
        };

        let climaResp;
        if (window.ProduccionApi && typeof window.ProduccionApi.consultarClimaCurado === "function") {
            climaResp = await window.ProduccionApi.consultarClimaCurado(climaPayload);
        } else {
            const rawRes = await fetch("/api/produccion/clima", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(climaPayload)
            });
            const body = await rawRes.json().catch(() => null);
            climaResp = (rawRes.ok && body && body.ok)
                ? { ok: true, data: body.data, errors: [], warnings: body.warnings || [] }
                : { ok: false, data: null, errors: body?.errors || ["Error al consultar el clima."], warnings: [] };
        }

        if (!climaResp.ok || !climaResp.data) {
            const errTxt = (climaResp.errors && climaResp.errors[0]) || "No se pudieron obtener los datos climáticos.";
            if (alertsDiv) {
                clearDomNode(alertsDiv);
                alertsDiv.appendChild(createAlertCard("error", "❌ Error al consultar clima y curado", errTxt));
            }
            if (detailsDiv) {
                clearDomNode(detailsDiv);
                detailsDiv.appendChild(aridosEl("div", {
                    style: { color: "var(--error)", textAlign: "center", padding: "24px 10px" },
                    text: errTxt
                }));
            }
            showToast(errTxt, "error");
            return;
        }

        const cData = climaResp.data;
        const currentTemp = Number.isFinite(Number(cData.temp)) ? Number(cData.temp) : 20.0;
        const currentHum = Number.isFinite(Number(cData.hum)) ? Number(cData.hum) : 50.0;
        const currentWind = Number.isFinite(Number(cData.wind)) ? Number(cData.wind) : 10.0;
        const evapRate = Number.isFinite(Number(cData.evapRate)) ? Number(cData.evapRate) : 0.0;
        const maxForecastEvap = Number.isFinite(Number(cData.maxEvap72h)) ? Number(cData.maxEvap72h) : evapRate;
        const isFarFuture = Boolean(cData.isFarFuture);
        const slicedHourly = cData.hourly || { time: [], temperature_2m: [], relative_humidity_2m: [], wind_speed_10m: [] };
        const rainAlerts = Array.isArray(cData.rainAlerts) ? cData.rainAlerts : [];
        const freezeAlerts = Array.isArray(cData.freezeAlerts) ? cData.freezeAlerts : [];
        const frostAlerts = Array.isArray(cData.frostAlerts) ? cData.frostAlerts : [];

        currentClimateTemp = currentTemp;

        let minForecastTemp = currentTemp;
        let freezeTime = "";
        if (Array.isArray(slicedHourly.temperature_2m) && slicedHourly.temperature_2m.length > 0) {
            slicedHourly.temperature_2m.forEach((tVal, idx) => {
                if (typeof tVal === "number" && tVal < minForecastTemp) {
                    minForecastTemp = tVal;
                    freezeTime = slicedHourly.time?.[idx] || "";
                }
            });
        }

        lastLocationData = {
            lat: lat,
            lon: lon,
            displayName: displayName
        };

        lastWeatherData = {
            temp: currentTemp,
            hum: currentHum,
            wind: currentWind,
            curingDays: cData.curingDays || 7,
            curingReason: cData.curingReason || "",
            waterFrequencyText: cData.waterFrequencyText || "Regar 3 veces al día (cada 8 horas)",
            evapRate: evapRate,
            maxEvap72h: maxForecastEvap,
            waterFrequencyHours: cData.waterFrequencyHours || 8,
            warnings: Array.isArray(climaResp.warnings) ? climaResp.warnings : [],
            hourly: slicedHourly
        };

        // Render layout safely
        if (detailsDiv) detailsDiv.style.display = "block";
        renderWeatherInfoInUI(lastLocationData, lastWeatherData);

        if (!alertsDiv) return;
        clearDomNode(alertsDiv);

        const buildAdditiveBtn = (label, typeKey, dose) => aridosEl("button", {
            type: "button",
            className: "btn btn-secondary btn-xs",
            style: { marginTop: "6px", marginRight: "6px", padding: "3px 8px", fontSize: "0.72rem", cursor: "pointer" },
            text: label,
            onClick: () => {
                if (typeof window.applyRecommendedAdditive === "function") {
                    window.applyRecommendedAdditive(typeKey, dose);
                }
            }
        });

        const addressStr = JSON.stringify(osmData.address || {}).toLowerCase();
        const coastalKeywords = ["mar", "playa", "costa", "atlántico", "bahía", "puerto", "beach", "ocean", "del plata", "gesell", "pinamar", "necochea", "comodoro", "madryn"];
        const riverKeywords = ["río", "rio", "arroyo", "lago", "laguna", "delta", "tigre", "paraná", "uruguay", "lujan", "water"];
        const patagoniaProvinces = ["santa cruz", "chubut", "tierra del fuego", "río negro", "rio negro", "neuquén", "neuquen", "ushuaia", "bariloche"];
        
        const isMarine = coastalKeywords.some(kw => addressStr.includes(kw));
        const isRiver = riverKeywords.some(kw => addressStr.includes(kw));
        const province = (address.state || address.province || address.county || "").toLowerCase();
        const isPatagonia = patagoniaProvinces.some(kw => province.includes(kw) || addressStr.includes(kw));
        
        if (evapRate > 1.0) {
            alertsDiv.appendChild(createAlertCard("warning", "⚠️ Alta Evaporación Crítica Actual", [
                "La tasa de evaporación actual es de ",
                aridosEl("strong", { text: `${evapRate.toFixed(2)} kg/m²/h` }),
                ". Riesgo extremo de fisuración plástica. Se sugiere aplicar retardante ",
                aridosEl("strong", { text: "PROTEX Retard" }),
                " (0.35%).",
                aridosEl("br"),
                buildAdditiveBtn("⚡ Aplicar PROTEX Retard (0.35%)", "protex_retard", 0.35)
            ]));
        } else if (evapRate > 0.5) {
            alertsDiv.appendChild(createAlertCard("info", "💡 Evaporación Moderada Actual", [
                "La tasa de evaporación actual es de ",
                aridosEl("strong", { text: `${evapRate.toFixed(2)} kg/m²/h` }),
                ". Mantener curado húmedo estándar."
            ]));
        }
        
        if (minForecastTemp < 3.0 || freezeAlerts.length > 0 || frostAlerts.length > 0) {
            const refFreeze = freezeTime || freezeAlerts[0]?.time || frostAlerts[0]?.time || "";
            const formattedTime = refFreeze
                ? new Date(refFreeze).toLocaleString("es-AR", { weekday: 'short', hour: '2-digit', minute: '2-digit' })
                : "las próximas 72 hs";
            alertsDiv.appendChild(createAlertCard("error", "❄️ Peligro de Heladas (Curado Inicial 72hs)", [
                "Se prevé una mínima de ",
                aridosEl("strong", { text: `${minForecastTemp.toFixed(1)} °C` }),
                " (",
                aridosEl("strong", { text: formattedTime }),
                "). Riesgo de congelamiento.",
                aridosEl("br"),
                buildAdditiveBtn("⚡ Aplicar PROTEX Frio 10 (2.00%)", "protex_frio_10", 2.00)
            ]));
        }
        
        if (maxForecastEvap > 1.0) {
            alertsDiv.appendChild(createAlertCard("warning", "🔥 Riesgo de Deshidratación (Curado Inicial 72hs)", [
                "Se prevé un pico de evaporación de ",
                aridosEl("strong", { text: `${maxForecastEvap.toFixed(2)} kg/m²/h` }),
                " en la ventana de 72 horas.",
                aridosEl("br"),
                buildAdditiveBtn("⚡ Aplicar PROTEX Retard (0.35%)", "protex_retard", 0.35)
            ]));
        }
        
        if (isMarine) {
            alertsDiv.appendChild(createAlertCard("warning", "🌊 Exposición Marina Detectada (Clase A3)", [
                "La cercanía a la costa expone la armadura a cloruros. Se exige muy baja permeabilidad (mínimo H30).",
                aridosEl("br"),
                buildAdditiveBtn("⚡ Aplicar SikaFume® (8%)", "sikafume_silice", 8.00),
                buildAdditiveBtn("⚡ Aplicar PROTEX 2011 (0.60%)", "protex_2011", 0.60)
            ]));
        }
        if (isRiver && !isMarine) {
            alertsDiv.appendChild(createAlertCard("info", "💧 Exposición a Humedad (Ríos/Delta)", [
                "La cercanía a humedales o cuerpos de agua incrementa el riesgo de absorción capilar.",
                aridosEl("br"),
                buildAdditiveBtn("⚡ Aplicar PROTEX Hidro (2% agua)", "protex_hidro", 2.00)
            ]));
        }
        if (isPatagonia) {
            alertsDiv.appendChild(createAlertCard("error", "🏔️ Clima Frío Regional (Patagonia/Andes)", [
                "Zona de heladas frecuentes y ciclos de congelamiento/deshielo.",
                aridosEl("br"),
                buildAdditiveBtn("⚡ Aplicar PROTEX 3 Aire (0.10%)", "protex_3", 0.10)
            ]));
        }

        if (rainAlerts.length > 0) {
            const nextRain = rainAlerts[0];
            const rDateObj = new Date(nextRain.time);
            const rLabel = Number.isNaN(rDateObj.getTime())
                ? String(nextRain.time)
                : `${rDateObj.toLocaleDateString("es-AR", { day: 'numeric', month: 'numeric' })} a las ${rDateObj.toLocaleTimeString("es-AR", { hour: '2-digit', minute: '2-digit' })} hs`;
            alertsDiv.appendChild(createAlertCard("error", "🌧️ Alerta de Lluvias durante Hormigonado", [
                "Se detectó probabilidad de lluvia para el día ",
                aridosEl("strong", { text: rLabel }),
                ` (${nextRain.prob ?? 0}% de prob., ${Number(nextRain.amount ?? 0).toFixed(1)} mm). ¡Asegúrese de contar con lonas cobertoras o postergue el vertido!`
            ]));
        }
        
        if (alertsDiv.children.length === 0) {
            alertsDiv.appendChild(createAlertCard("success", "✅ Condiciones Óptimas de Curado", "El pronóstico a 72hs indica clima templado y sin vientos fuertes. Sin riesgos de heladas o deshidratación prematura detectados."));
        }

        if (isFuture) {
            let warnTitle = "";
            let warnNodes = [];
            let warnType = "warning";
            const diffDays = Math.ceil((selectedDate.getTime() - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24));
            const dateStrEs = selectedDate.toLocaleDateString("es-AR");

            if (isFarFuture || diffDays > 15) {
                warnTitle = "⚠️ Fecha Fuera de Rango de Pronóstico Directo";
                warnNodes = [
                    "La fecha seleccionada (",
                    aridosEl("strong", { text: dateStrEs }),
                    ") supera los 15 días de pronóstico disponibles de Open-Meteo. Se calculó usando el último tramo como referencia. ",
                    aridosEl("strong", { text: "Se recomienda verificar el clima manualmente si difiere significativamente" }),
                    "."
                ];
                warnType = "error";
            } else if (diffDays >= 8) {
                warnTitle = "⚠️ Pronóstico a Largo Plazo - Incertidumbre Alta";
                warnNodes = [
                    "Estás consultando el clima estimado para el día ",
                    aridosEl("strong", { text: dateStrEs }),
                    ` (dentro de ${diffDays} días). Volvé a consultar el clima 48 horas antes de hormigonar.`
                ];
                warnType = "warning";
            } else if (diffDays >= 4) {
                warnTitle = "⛅ Pronóstico a Mediano Plazo - Incertidumbre Moderada";
                warnNodes = [
                    "Estás consultando el clima estimado para el día ",
                    aridosEl("strong", { text: dateStrEs }),
                    ` (dentro de ${diffDays} días). Monitoreá los cambios climáticos conforme se acerque el día de vaciado.`
                ];
                warnType = "info";
            } else {
                warnTitle = "✅ Pronóstico a Corto Plazo - Alta Confiabilidad";
                warnNodes = [
                    "Estás consultando el clima para el día ",
                    aridosEl("strong", { text: dateStrEs }),
                    ` (dentro de ${diffDays} días). El pronóstico para este intervalo es altamente confiable.`
                ];
                warnType = "success";
            }

            const timeWarnCard = createAlertCard(warnType, warnTitle, warnNodes);
            alertsDiv.insertBefore(timeWarnCard, alertsDiv.firstChild);
        }
        
        renderAdditivesList();
        checkSikaFumeVisibility();
        calculateAndUpdate();
        
    } catch (err) {
        console.error(err);
        showToast("Error al obtener datos climáticos o geográficos: " + (err?.message || "desconocido"), "error");
    } finally {
        if (btn) btn.disabled = false;
        if (spinner) spinner.classList.add("hidden");
    }
}

function initOrUpdateMap() {
    const mapEl = document.getElementById("curingMap");
    if (!mapEl) return;
    
    // Get lat/lon from unified site location or inputGpsCoords (sin fallback al Obelisco)
    const coordsInput = document.getElementById("inputGpsCoords");
    let lat = null;
    let lon = null;
    if (window.HormigonSiteLocation && typeof window.HormigonSiteLocation.getSiteLocation === "function") {
        const shared = window.HormigonSiteLocation.getSiteLocation();
        const hasValid = window.HormigonSiteLocation.hasValidSiteCoordinates
            ? window.HormigonSiteLocation.hasValidSiteCoordinates(shared)
            : (shared && Number.isFinite(Number(shared.lat)) && Number.isFinite(Number(shared.lon)));
        if (hasValid) {
            lat = Number(shared.lat);
            lon = Number(shared.lon);
            if (coordsInput) coordsInput.value = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
        } else if (coordsInput) {
            coordsInput.value = "";
        }
        updateProduccionLocationSyncBadge(shared);
    } else if (coordsInput && coordsInput.value) {
        const parsed = parseSiteCoordsPair(coordsInput.value);
        if (parsed) {
            lat = parsed.lat;
            lon = parsed.lon;
        }
    }
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);
    
    if (typeof L === "undefined") {
        if (window.HormigonLazyInit?.ensureLeafletLoaded) {
            window.HormigonLazyInit.ensureLeafletLoaded().then((loadedL) => {
                if (loadedL) initOrUpdateMap();
            });
        }
        return;
    }
    
    if (!curingMapInstance) {
        // Initialize map (zoom 15 si hay obra fijada; vista general sin pin si está vacía)
        curingMapInstance = L.map('curingMap').setView(hasCoords ? [lat, lon] : [-25, -58], hasCoords ? 15 : 3);

        // Capas públicas sin API key (OpenStreetMap Callejero + Satelital Esri)
        const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(curingMapInstance);

        const satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri',
            maxZoom: 19
        });

        L.control.layers(
            { "Callejero": osmLayer, "Satelital": satLayer },
            null,
            { position: "topright" }
        ).addTo(curingMapInstance);

        if (typeof ResizeObserver !== "undefined" && !mapEl.dataset.resizeObserverAttached) {
            mapEl.dataset.resizeObserverAttached = "1";
            const ro = new ResizeObserver(() => {
                if (curingMapInstance && mapEl.offsetWidth > 0 && mapEl.offsetHeight > 0) {
                    curingMapInstance.invalidateSize();
                }
            });
            ro.observe(mapEl);
        }
        
        // Add draggable marker ONLY if obra has real coordinates
        if (hasCoords) {
            curingMarkerInstance = L.marker([lat, lon], { draggable: true }).addTo(curingMapInstance);
            curingMarkerInstance.on('dragend', function () {
                const position = curingMarkerInstance.getLatLng();
                const roundedLat = position.lat.toFixed(6);
                const roundedLon = position.lng.toFixed(6);
                if (coordsInput) {
                    coordsInput.value = `${roundedLat}, ${roundedLon}`;
                }
                syncSharedSiteLocationFromProduccion(Number(roundedLat), Number(roundedLon));
                detectAndApplyNormFromSite(Number(roundedLat), Number(roundedLon));
                const existingPlant = window.HormigonSiteLocation?.getPlantLocation?.();
                if (existingPlant) calcProdPlantRoute(existingPlant.lat, existingPlant.lon);
                showProduccionWeatherPendingHint("Ubicación actualizada y sincronizada con Proyecto y Obra. Confirmá la Fecha y Hora prevista de colada y pulsá «Confirmar Fecha/Hora y Consultar Clima».");
            });
        } else {
            showProduccionWeatherPendingHint("Sin ubicación fijada. Definila en Proyecto y Obra o hacé clic en el mapa.");
        }

        // Al hacer clic en el mapa: marca Obra o Planta según el selector activo (SIN clima)
        curingMapInstance.on('click', function (e) {
            const roundedLat = e.latlng.lat.toFixed(6);
            const roundedLon = e.latlng.lng.toFixed(6);
            if (prodMapClickMode === "planta") {
                const pInp = document.getElementById("inputProdPlantCoords");
                if (pInp) pInp.value = `${roundedLat}, ${roundedLon}`;
                calcProdPlantRoute(Number(roundedLat), Number(roundedLon));
                return;
            }
            if (!curingMarkerInstance) {
                curingMarkerInstance = L.marker(e.latlng, { draggable: true }).addTo(curingMapInstance);
                curingMarkerInstance.on('dragend', function () {
                    const position = curingMarkerInstance.getLatLng();
                    const rl = position.lat.toFixed(6);
                    const rn = position.lng.toFixed(6);
                    if (coordsInput) coordsInput.value = `${rl}, ${rn}`;
                    syncSharedSiteLocationFromProduccion(Number(rl), Number(rn));
                    detectAndApplyNormFromSite(Number(rl), Number(rn));
                    const existingPlant = window.HormigonSiteLocation?.getPlantLocation?.();
                    if (existingPlant) calcProdPlantRoute(existingPlant.lat, existingPlant.lon);
                });
            } else {
                curingMarkerInstance.setLatLng(e.latlng);
            }
            if (coordsInput) {
                coordsInput.value = `${roundedLat}, ${roundedLon}`;
            }
            syncSharedSiteLocationFromProduccion(Number(roundedLat), Number(roundedLon));
            detectAndApplyNormFromSite(Number(roundedLat), Number(roundedLon));
            const existingPlant = window.HormigonSiteLocation?.getPlantLocation?.();
            if (existingPlant) calcProdPlantRoute(existingPlant.lat, existingPlant.lon);
            showProduccionWeatherPendingHint("Ubicación actualizada y sincronizada con Proyecto y Obra. Confirmá la Fecha y Hora prevista de colada y pulsá «Confirmar Fecha/Hora y Consultar Clima».");
        });

        if (window.HormigonSiteLocation) {
            updateCuringPlantAndRouteOnMap(window.HormigonSiteLocation.getSiteLocation());
        }
    } else {
        // Map already exists, update view and marker
        if (hasCoords) {
            curingMapInstance.setView([lat, lon], 15);
            if (!curingMarkerInstance) {
                curingMarkerInstance = L.marker([lat, lon], { draggable: true }).addTo(curingMapInstance);
            } else {
                curingMarkerInstance.setLatLng([lat, lon]);
            }
        } else {
            if (curingMarkerInstance) {
                curingMapInstance.removeLayer(curingMarkerInstance);
                curingMarkerInstance = null;
            }
            curingMapInstance.setView([-25, -58], 3);
        }
        if (window.HormigonSiteLocation) {
            updateCuringPlantAndRouteOnMap(window.HormigonSiteLocation.getSiteLocation());
        }
        setTimeout(() => {
            curingMapInstance.invalidateSize();
        }, 100);
    }
}

function renderWeatherInfoInUI(location, weather) {
    const detailsDiv = document.getElementById("curingWeatherInfo");
    if (!detailsDiv) return;
    
    const displayName = location.displayName || "Ubicación Desconocida";
    const currentTemp = weather.temp !== null && weather.temp !== undefined ? Number(weather.temp) : 20.0;
    const currentHum = weather.hum !== null && weather.hum !== undefined ? Number(weather.hum) : 50.0;
    const currentWind = weather.wind !== null && weather.wind !== undefined ? Number(weather.wind) : 10.0;
    const hourly = weather.hourly;
    
    const forecastNodes = [];
    if (hourly && Array.isArray(hourly.time)) {
        for (let i = 0; i < hourly.time.length; i += 6) {
            const timeStr = hourly.time[i];
            const temp = hourly.temperature_2m?.[i] !== null && hourly.temperature_2m?.[i] !== undefined ? Number(hourly.temperature_2m[i]) : 20.0;
            const hum = hourly.relative_humidity_2m?.[i] !== null && hourly.relative_humidity_2m?.[i] !== undefined ? Number(hourly.relative_humidity_2m[i]) : 50.0;
            const wind = hourly.wind_speed_10m?.[i] !== null && hourly.wind_speed_10m?.[i] !== undefined ? Number(hourly.wind_speed_10m[i]) : 10.0;
            
            const dateObj = new Date(timeStr);
            const formattedDate = dateObj.toLocaleDateString("es-AR", { day: 'numeric', month: 'numeric' });
            const formattedDay = dateObj.toLocaleDateString("es-AR", { weekday: 'short' });
            const formattedHour = dateObj.toLocaleTimeString("es-AR", { hour: '2-digit', minute: '2-digit' });
            
            const hTc = temp + 2;
            const hr = Math.max(0, Math.min(100, hum)) / 100;
            const termC = Math.pow(Math.max(0, hTc + 18), 2.5);
            const termA = hr * Math.pow(Math.max(0, temp + 18), 2.5);
            const hEvap = Math.max(0, 5 * (termC - termA) * (Math.max(0, wind) + 4) * 1e-6);
            
            let riskIcon = "✅";
            let riskColor = "var(--success)";
            let riskText = "Curado Normal";
            if (temp < 3.0) {
                riskIcon = "❄️";
                riskColor = "var(--accent)";
                riskText = "Peligro Congelamiento";
            } else if (hEvap > 1.0) {
                riskIcon = "⚠️";
                riskColor = "var(--error)";
                riskText = "Evaporación Crítica";
            } else if (hEvap > 0.5) {
                riskIcon = "⛅";
                riskColor = "var(--warning)";
                riskText = "Evaporación Moderada";
            }
            
            forecastNodes.push(aridosEl("div", {
                className: "forecast-item",
                style: {
                    flex: "0 0 auto",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    backgroundColor: "rgba(255,255,255,0.02)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "6px",
                    padding: "6px 10px",
                    fontSize: "0.72rem",
                    minWidth: "80px",
                    textAlign: "center",
                    gap: "3px"
                }
            }, [
                aridosEl("span", { style: { fontWeight: "600", color: "var(--text-muted)", textTransform: "capitalize" }, text: `${formattedDay} ${formattedDate}` }),
                aridosEl("span", { style: { color: "var(--text-muted)", fontSize: "0.65rem" }, text: `${formattedHour} hs` }),
                aridosEl("span", { style: { fontSize: "0.95rem", fontWeight: "700", color: "var(--text)", margin: "2px 0" }, text: `${temp.toFixed(1)}°C` }),
                aridosEl("span", { title: riskText, style: { color: riskColor, fontSize: "0.85rem" }, text: riskIcon }),
                aridosEl("span", { style: { fontSize: "0.62rem", color: "var(--text-muted)" }, text: `💨 ${wind.toFixed(0)} km/h` }),
                aridosEl("span", { style: { fontSize: "0.62rem", color: "var(--text-muted)" }, text: `💧 ${hum}%` })
            ]));
        }
    }
    
    const curingDays = weather.curingDays || 7;
    const curingReason = weather.curingReason || "Temperatura y humedad moderadas (Curado estándar reglamentario).";
    const waterFrequencyText = weather.waterFrequencyText || "Regar 3 veces al día (cada 8 horas)";
    const evapRate = weather.evapRate !== undefined ? Number(weather.evapRate) : 0.15;
    
    const displayCuringDays = document.getElementById("displayCuringDays");
    if (displayCuringDays) displayCuringDays.textContent = `${curingDays} días`;
    
    const displayCuringReason = document.getElementById("displayCuringReason");
    if (displayCuringReason) displayCuringReason.textContent = curingReason;
    
    const displayWaterFrequency = document.getElementById("displayWaterFrequency");
    if (displayWaterFrequency) displayWaterFrequency.textContent = waterFrequencyText;
    
    const displayEvapRate = document.getElementById("displayEvapRate");
    if (displayEvapRate) {
        clearDomNode(displayEvapRate);
        displayEvapRate.append(
            "Tasa de evaporación: ",
            aridosEl("strong", { text: `${evapRate.toFixed(2)} kg/m²/h` })
        );
    }
    
    const btnStartProduction = document.getElementById("btnStartProduction");
    if (btnStartProduction) btnStartProduction.dataset.days = curingDays;
    
    clearDomNode(detailsDiv);
    detailsDiv.appendChild(aridosEl("div", { style: { marginBottom: "8px" } }, [
        aridosEl("strong", { text: "📍 Ubicación detectada:" }),
        aridosEl("br"),
        aridosEl("span", { style: { fontSize: "0.75rem", color: "var(--text)" }, text: displayName })
    ]));
    detailsDiv.appendChild(aridosEl("div", {
        style: {
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "8px",
            backgroundColor: "rgba(255,255,255,0.02)",
            padding: "8px",
            borderRadius: "6px",
            border: "1px solid var(--border-color)",
            marginBottom: "12px",
            fontSize: "0.72rem",
            boxSizing: "border-box"
        }
    }, [
        aridosEl("div", { style: { textAlign: "center" } }, ["⛅ ", aridosEl("strong", { text: "Clima:" }), ` ${currentTemp.toFixed(1)} °C`]),
        aridosEl("div", { style: { textAlign: "center" } }, ["💧 ", aridosEl("strong", { text: "Hum:" }), ` ${currentHum}%`]),
        aridosEl("div", { style: { textAlign: "center" } }, ["💨 ", aridosEl("strong", { text: "Viento:" }), ` ${currentWind.toFixed(1)} km/h`])
    ]));
    detailsDiv.appendChild(aridosEl("div", { style: { marginTop: "5px", marginBottom: "5px" } }, [
        aridosEl("strong", { text: "📅 Pronóstico de Curado (72 hs de la colada):" })
    ]));
    const scroller = aridosEl("div", {
        className: "forecast-scroller",
        style: { display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "8px", marginTop: "5px" }
    }, forecastNodes.length > 0
        ? forecastNodes
        : [aridosEl("p", { style: { fontSize: "0.7rem", color: "var(--text-muted)" }, text: "Sin datos de pronóstico." })]);
    detailsDiv.appendChild(scroller);
    
    initOrUpdateMap();
}



function createAlertCard(type, title, content) {
    const card = document.createElement("div");
    const mappedType = (type === "error" || type === "warning" || type === "info") ? type : "success";
    card.className = `alert-card alert-${mappedType}`;
    card.appendChild(aridosEl("strong", { text: String(title ?? "") }));
    card.appendChild(aridosEl("br"));
    const items = Array.isArray(content) ? content : [content];
    items.forEach(item => {
        if (item === undefined || item === null || item === false) return;
        if (item instanceof Node) {
            card.appendChild(item);
        } else {
            card.appendChild(document.createTextNode(String(item)));
        }
    });
    return card;
}

function addAdditiveIfMissing(typeKey, defaultDose) {
    const exists = additives.some(a => a.typeKey === typeKey);
    if (!exists) {
        const spec = PREDEFINED_ADDITIVES[typeKey];
        if (spec) {
            additives.push({
                id: `add_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                typeKey: typeKey,
                name: spec.name,
                dosage: defaultDose || spec.defaultDosage,
                minDosage: spec.minDosage,
                maxDosage: spec.maxDosage,
                density: spec.density,
                type: spec.type,
                dosageBasis: spec.dosageBasis || "cement"
            });
            return true;
        }
    }
    return false;
}

window.applyRecommendedAdditive = function(typeKey, dosage) {
    const added = addAdditiveIfMissing(typeKey, dosage);
    renderAdditivesList();
    checkSikaFumeVisibility();
    if (!isManualCementOverride) autoAdjustCustomParamsFromStrength();
    calculateAndUpdate();
    const spec = PREDEFINED_ADDITIVES[typeKey];
    showToast(added ? `Aditivo ${spec?.name || typeKey} aplicado (${dosage}%).` : `El aditivo ${spec?.name || typeKey} ya estaba en la mezcla.`, "info");
};

function updateMixModeUI(isManual, cementM3, effWC) {
    const lbl = document.getElementById("lblMixModeText");
    const btn = document.getElementById("btnResetAutoMixMode");
    const banner = document.getElementById("mixModeBanner");
    if (!lbl) return;
    if (isManual) {
        lbl.innerText = `🔧 Modo Simulación / Ajuste Manual (${Math.round(cementM3)} kg/m³, a/c ${Number(effWC).toFixed(2)})`;
        lbl.style.color = "#f59e0b";
        if (banner) {
            banner.style.background = "rgba(245, 158, 11, 0.10)";
            banner.style.borderColor = "rgba(245, 158, 11, 0.45)";
        }
        if (btn) btn.style.display = "inline-block";
    } else {
        lbl.innerText = "⚙️ Modo Diseño Automático (según f'c objetivo)";
        lbl.style.color = "var(--primary)";
        if (banner) {
            banner.style.background = "rgba(59, 130, 246, 0.08)";
            banner.style.borderColor = "rgba(59, 130, 246, 0.3)";
        }
        if (btn) btn.style.display = "none";
    }
}

function loadCalibratedCementK() {
    // Se utilizan únicamente las constantes K estándar de fábrica (sin calibración local en Lab. Hormigón)
    window.CEMENT_K = { ...STANDARD_CEMENT_K };
}

function updateCalibratedKStatusUI() { /* reservado para futuro Lab. de Cemento */ }
function calibrateCementK() { /* eliminado de Lab. de Hormigón */ }
function resetCementK() {
    window.CEMENT_K = { ...STANDARD_CEMENT_K };
}

// LocalStorage + Supabase Persistence for Saved Mixes
let LOCAL_STORAGE_MIXES_KEY = "hormigonmix_saved_mixes";
let lastKnownHormigonAuth = { loggedIn: false, email: null, userId: null };

function readLocalMixesFromKey(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function readAllLocalPendingMixes() {
    const baseKey = "hormigonmix_saved_mixes";
    const listA = readLocalMixesFromKey(LOCAL_STORAGE_MIXES_KEY);
    const listB = LOCAL_STORAGE_MIXES_KEY !== baseKey ? readLocalMixesFromKey(baseKey) : [];
    const seen = new Set();
    const merged = [];
    for (const raw of [...listA, ...listB]) {
        if (!raw || typeof raw !== "object") continue;
        const norm = window.HormigonHistoryStore?.normalizeHormigonMix
            ? window.HormigonHistoryStore.normalizeHormigonMix(raw)
            : raw;
        const dedupKey = `${norm.id || ""}::${String(norm.name || "").toLowerCase()}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);
        merged.push(norm);
    }
    return merged;
}

function renderHormigonImportStatus(errors = [], warnings = [], successMsg = "") {
    const box = document.getElementById("hormigonImportStatusBox");
    if (!box) return;
    clearDomNode(box);

    if (successMsg) {
        box.appendChild(aridosEl("div", {
            className: "aridos-status-card aridos-status-ok",
            text: `✅ ${successMsg}`
        }));
    }
    if (Array.isArray(warnings) && warnings.length > 0) {
        box.appendChild(aridosEl("div", {
            className: "aridos-status-card aridos-status-warn",
            text: `⚠️ ${warnings.join(" | ")}`
        }));
    }
    if (Array.isArray(errors) && errors.length > 0) {
        box.appendChild(aridosEl("div", {
            className: "aridos-status-card aridos-status-err",
            text: `❌ ${errors.join(" | ")}`
        }));
    }
}

function renderHormigonCloudSyncBar(authState = lastKnownHormigonAuth, cloudError = null) {
    const bar = document.getElementById("hormigonCloudSyncBar");
    if (!bar) return;
    clearDomNode(bar);

    const pendingCount = (savedMixes || []).filter(m => m && !m.cloud_id && m.source !== "saved_mixes").length;
    if (!authState || !authState.loggedIn) {
        bar.appendChild(aridosEl("span", {
            className: "suelos-sync-note",
            text: "💾 Modo local: las mezclas se guardan en este navegador. Iniciá sesión para sincronizarlas con tu cuenta."
        }));
        return;
    }

    const msg = cloudError
        ? `⚠️ Sin conexión con Supabase (${cloudError}); trabajando en modo local.`
        : `☁️ Cuenta conectada (${authState.email || "Sesión activa"}) · Persistencia activa en Supabase (disciplina: hormigon)`;
    bar.appendChild(aridosEl("span", { className: "suelos-sync-note", text: msg }));

    if (pendingCount > 0 && window.HormigonHistoryStore && typeof window.HormigonHistoryStore.syncLocalMixesToCloudAsync === "function") {
        const btnSync = aridosEl("button", {
            type: "button",
            id: "btnSyncLocalHormigonToCloud",
            className: "btn btn-primary btn-xs",
            text: `☁️ Sincronizar mezclas locales con mi cuenta (${pendingCount})`,
            onClick: async () => {
                btnSync.disabled = true;
                btnSync.textContent = "⏳ Sincronizando...";
                const res = await window.HormigonHistoryStore.syncLocalMixesToCloudAsync(savedMixes);
                savedMixes = res.updatedMixes || savedMixes;
                saveSavedMixesToLocalStorage();
                // Limpiar también clave base anónima si quedaron copias pendientes sincronizadas
                if (LOCAL_STORAGE_MIXES_KEY !== "hormigonmix_saved_mixes") {
                    try {
                        const basePending = readLocalMixesFromKey("hormigonmix_saved_mixes")
                            .filter(b => !savedMixes.some(s => (s.id === b.id || String(s.name || "").toLowerCase() === String(b.name || "").toLowerCase()) && s.cloud_id));
                        localStorage.setItem("hormigonmix_saved_mixes", JSON.stringify(basePending));
                    } catch { /* noop */ }
                }
                await loadSavedMixes();
                if (res.ok) {
                    renderHormigonImportStatus([], [], `Sincronización completada: ${res.synced} subida(s), ${res.skipped} ya existente(s) omitida(s).`);
                } else {
                    renderHormigonImportStatus(res.errors || ["No se pudieron sincronizar todas las mezclas."]);
                }
            }
        });
        bar.appendChild(btnSync);
    }
}

function exportSavedMixesJSON() {
    const storeApi = window.HormigonHistoryStore;
    const payload = storeApi && typeof storeApi.buildHormigonBackupPayload === "function"
        ? storeApi.buildHormigonBackupPayload(savedMixes)
        : { schemaVersion: 1, disciplina: "hormigon", exportedAt: new Date().toISOString(), mixes: savedMixes };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `hormigonia_mezclas_respaldo_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    renderHormigonImportStatus([], [], `Respaldo exportado (${payload.mixes.length} mezcla(s)).`);
}

async function importSavedMixesJSON(file) {
    const storeApi = window.HormigonHistoryStore;
    if (!storeApi || typeof storeApi.validateHormigonBackupFile !== "function" || typeof storeApi.importHormigonBackupJson !== "function") {
        renderHormigonImportStatus(["El módulo de respaldo de Hormigón todavía está cargando."]);
        return;
    }

    const fileCheck = storeApi.validateHormigonBackupFile(file);
    if (!fileCheck.ok) {
        renderHormigonImportStatus([fileCheck.error]);
        return;
    }

    let rawText = "";
    try {
        rawText = await file.text();
    } catch {
        renderHormigonImportStatus(["No se pudo leer el archivo JSON seleccionado."]);
        return;
    }

    const res = storeApi.importHormigonBackupJson(rawText, savedMixes);
    if (!res.ok && res.imported === 0 && res.skippedDuplicates === 0) {
        renderHormigonImportStatus(res.errors || ["Error al importar respaldo JSON."]);
        return;
    }

    if (Array.isArray(res.newMixes) && res.newMixes.length > 0) {
        savedMixes = [...res.newMixes, ...savedMixes];
        saveSavedMixesToLocalStorage();
        renderSavedMixesTable();
        renderHormigonCloudSyncBar(lastKnownHormigonAuth, null);
    }

    const warns = [];
    if (res.skippedDuplicates > 0) {
        warns.push(`${res.skippedDuplicates} mezcla(s) duplicada(s) omitida(s) para no sobrescribir tus diseños.`);
    }
    if (res.rejectedInvalid > 0) {
        warns.push(`${res.rejectedInvalid} entrada(s) inválida(s) descartada(s).`);
    }
    const summaryMsg = res.imported > 0
        ? `Importación completada: ${res.imported} mezcla(s) agregada(s).`
        : "No se agregaron mezclas nuevas (todas ya existían en tu historial).";
    renderHormigonImportStatus(res.errors || [], warns, summaryMsg);
}

async function loadSavedMixes() {
    const storeApi = window.HormigonHistoryStore;
    const localList = readAllLocalPendingMixes();

    try {
        if (storeApi && typeof storeApi.fetchCloudHormigonMixesAsync === "function") {
            const { auth, cloudMixes, cloudError } = await storeApi.fetchCloudHormigonMixesAsync();
            lastKnownHormigonAuth = auth || { loggedIn: false, email: null, userId: null };

            if (lastKnownHormigonAuth.loggedIn && !cloudError) {
                const cloudIds = new Set();
                const cloudNames = new Set();
                for (const cm of cloudMixes) {
                    if (cm.id) cloudIds.add(String(cm.id));
                    if (cm.cloud_id) cloudIds.add(String(cm.cloud_id));
                    if (cm.legacy_saved_mix_id) cloudIds.add(String(cm.legacy_saved_mix_id));
                    if (cm.name) cloudNames.add(String(cm.name).trim().toLowerCase());
                }
                const unsyncedLocals = localList.filter(lm => {
                    if (!lm || lm.cloud_id || lm.source === "saved_mixes") return false;
                    const idHit = lm.id && cloudIds.has(String(lm.id));
                    const nameHit = lm.name && cloudNames.has(String(lm.name).trim().toLowerCase());
                    return !idHit && !nameHit;
                });
                savedMixes = [...unsyncedLocals, ...cloudMixes].sort((a, b) => (b.savedDate || 0) - (a.savedDate || 0));
                saveSavedMixesToLocalStorage();
            } else if (lastKnownHormigonAuth.loggedIn && cloudError) {
                savedMixes = localList;
            } else {
                savedMixes = localList;
            }
            renderSavedMixesTable();
            renderHormigonCloudSyncBar(lastKnownHormigonAuth, cloudError);
            return;
        }

        // Fallback previo a store-ready
        const { supabase, getUserMixes } = window;
        if (currentUserSession && supabase && typeof getUserMixes === "function") {
            const mixes = await getUserMixes();
            savedMixes = mixes.map(dbMix => {
                let materials = dbMix.materials;
                if (typeof materials === "string") {
                    try { materials = JSON.parse(materials); } catch (e) { materials = {}; }
                }
                materials = materials || {};

                let additives = dbMix.additives;
                if (typeof additives === "string") {
                    try { additives = JSON.parse(additives); } catch (e) { additives = []; }
                }
                additives = additives || [];

                const mState = materials.state || {};
                const lab = mState.lab || materials.lab || {};

                if (lab.densCement && parseFloat(lab.densCement) < 100) {
                    lab.densCement = "1400";
                    lab.coefCement = "0.47";
                    lab.densSand = "1650";
                    lab.coefSand = "0.63";
                    lab.densGravilla = "1600";
                    lab.coefGravilla = "0.51";
                    lab.densGrava = "1600";
                    lab.coefGrava = "0.51";
                    if (lab.densGrava2) {
                        lab.densGrava2 = "1600";
                        lab.coefGrava2 = "0.51";
                    }
                }

                return {
                    id: dbMix.id,
                    cloud_id: null,
                    legacy_saved_mix_id: dbMix.id,
                    source: "saved_mixes",
                    disciplina: "hormigon",
                    sync_status: "synced",
                    name: dbMix.name,
                    concreteClass: dbMix.concrete_class,
                    norma: mState.norma || materials.config?.norma || "CIRSOC_201",
                    config: materials.config || {},
                    savedDate: new Date(dbMix.created_at).getTime(),
                    state: {
                        structuralElement: mState.structuralElement || "",
                        exposureClass: mState.exposureClass || dbMix.exposure_class || "",
                        concreteClass: mState.concreteClass || dbMix.concrete_class || "",
                        batchVolume: mState.batchVolume || dbMix.batch_volume || "80",
                        norma: mState.norma || materials.config?.norma || "CIRSOC_201",
                        sieveStandard: mState.sieveStandard || "ASTM",
                        selectedMixLots: mState.selectedMixLots || { arena: "", gravilla: "", grava: "", grava2: "" },
                        config: mState.config || materials.config || {},
                        additives: mState.additives || additives,
                        lab: lab,
                        currentMixIteration: mState.currentMixIteration || 0,
                        mixIterationHistory: mState.mixIterationHistory || []
                    },
                    location: materials.location || { lat: null, lon: null, displayName: "" },
                    weather: materials.weather || null
                };
            });
        } else {
            savedMixes = localList;
        }
    } catch (e) {
        console.error("Error loading saved mixes", e);
        savedMixes = localList;
    }
    renderSavedMixesTable();
    renderHormigonCloudSyncBar(lastKnownHormigonAuth, null);
}

function saveSavedMixesToLocalStorage() {
    try {
        localStorage.setItem(LOCAL_STORAGE_MIXES_KEY, JSON.stringify(savedMixes));
    } catch (e) {
        console.error("Error saving mixes to localStorage", e);
    }
}

function renderSavedMixesTable() {
    const tableBody = document.getElementById("savedMixesTableBody");
    const noSavedMsg = document.getElementById("noSavedMixesMessage");
    if (!tableBody) return;
    
    clearDomNode(tableBody);
    
    if (savedMixes.length === 0) {
        if (noSavedMsg) noSavedMsg.style.display = "block";
        return;
    }
    
    if (noSavedMsg) noSavedMsg.style.display = "none";
    
    savedMixes.forEach((mix, index) => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid var(--border-color)";
        
        const dateStr = mix.savedDate ? new Date(mix.savedDate).toLocaleString("es-AR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }) : "N/A";
        
        const cfg = mix.config || mix.state?.config || {};
        const cementKg = cfg.customCement || "N/A";
        const wcVal = cfg.customWC || "N/A";
        const maxSieve = cfg.maxSieveSize || "N/A";
        const methodNice = cfg.designMethod ? cfg.designMethod.charAt(0).toUpperCase() + cfg.designMethod.slice(1) : "N/A";
        
        let strengthNice = "";
        if (mix.concreteClass === "Personalizado") {
            strengthNice = `Manual (${cfg.manualStrength || 21} MPa)`;
        } else {
            strengthNice = String(mix.concreteClass || "H21");
        }

        const nameChildren = [
            aridosEl("span", { text: String(mix.name || "Mezcla Sin Nombre") })
        ];
        if (mix.sync_status === "pending_sync") {
            nameChildren.push(aridosEl("span", {
                style: { marginLeft: "6px", fontSize: "0.68rem", color: "#f59e0b", fontWeight: "normal" },
                text: "⏳ Pendiente"
            }));
        } else if (mix.cloud_id || mix.source === "saved_mixes") {
            nameChildren.push(aridosEl("span", {
                style: { marginLeft: "6px", fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: "normal" },
                text: "☁️"
            }));
        }
        if (mix.location && mix.location.displayName) {
            const shortLoc = String(mix.location.displayName).split(",")[0];
            nameChildren.push(aridosEl("div", {
                style: { fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: "normal", marginTop: "2px" },
                text: `📍 ${shortLoc}`
            }));
        }

        const actionsTd = aridosEl("td", { style: { padding: "8px", textAlign: "center", whiteSpace: "nowrap" } }, [
            aridosEl("button", {
                type: "button",
                className: "saved-mix-btn-load",
                dataset: { index },
                text: "📂 Cargar",
                onClick: () => loadSavedMixByIndex(index)
            }),
            document.createTextNode(" "),
            aridosEl("button", {
                type: "button",
                className: "saved-mix-btn-share",
                dataset: { index },
                text: "🔗 Compartir",
                onClick: () => shareSavedMixByIndex(index)
            }),
            document.createTextNode(" "),
            aridosEl("button", {
                type: "button",
                className: "saved-mix-btn-del",
                dataset: { index },
                text: "🗑️ Borrar",
                onClick: () => deleteSavedMixByIndex(index)
            })
        ]);

        tr.appendChild(aridosEl("td", { style: { padding: "8px", fontWeight: "600", color: "var(--accent)" } }, nameChildren));
        tr.appendChild(aridosEl("td", { style: { padding: "8px" }, text: strengthNice }));
        tr.appendChild(aridosEl("td", { style: { padding: "8px" }, text: methodNice }));
        tr.appendChild(aridosEl("td", { style: { padding: "8px" }, text: `${cementKg} kg/m³` }));
        tr.appendChild(aridosEl("td", { style: { padding: "8px" }, text: String(wcVal) }));
        tr.appendChild(aridosEl("td", { style: { padding: "8px" }, text: `${maxSieve} mm` }));
        tr.appendChild(aridosEl("td", { style: { padding: "8px", color: "var(--text-muted)", fontSize: "0.75rem" }, text: dateStr }));
        tr.appendChild(actionsTd);
        
        tableBody.appendChild(tr);
    });
}

function openShareModalWithLink(mixName, link) {
    activeSharedMixName = mixName || "Diseño HormigonIA";

    const shareModal = document.getElementById("shareModal");
    const inputShareLink = document.getElementById("inputShareLink");
    const btnShareWhatsApp = document.getElementById("btnShareWhatsApp");
    const btnShareEmail = document.getElementById("btnShareEmail");

    if (inputShareLink) inputShareLink.value = link;

    if (btnShareWhatsApp) {
        const text = encodeURIComponent(
`👷 *HormigonIA - Diseño de Mezcla* 🧪\n` +
`Te comparto la mezcla: *${activeSharedMixName}*\n\n` +
`🔗 *Enlace para abrir e importar:* ${link}`
        );
        btnShareWhatsApp.href = `https://api.whatsapp.com/send?text=${text}`;
    }

    if (btnShareEmail) {
        const subject = encodeURIComponent(`Diseño de Mezcla: ${activeSharedMixName} - HormigonIA`);
        const body = encodeURIComponent(`Te comparto la mezcla "${activeSharedMixName}". Haz clic en el siguiente enlace para abrirla e importarla en la calculadora:\n\n${link}`);
        btnShareEmail.href = `mailto:?subject=${subject}&body=${body}`;
    }

    if (shareModal) {
        shareModal.open = true;
        shareModal.classList.add("open");
    }
}

function shareCurrentMixViaModal(customName) {
    const state = buildCurrentMixStateForShare();
    const label = customName || currentCustomName || activeSharedMixName || `Mezcla ${state.concreteClass || "H21"}`;
    const link = buildCompactShareUrlFromState(state, label);
    openShareModalWithLink(label, link);
    return link;
}

window.buildCurrentMixStateForShare = buildCurrentMixStateForShare;
window.shareCurrentMixViaModal = shareCurrentMixViaModal;

function shareSavedMixByIndex(index) {
    const mix = savedMixes[index];
    if (!mix) return;

    const shareId = mix.cloud_id || (mix.source === "saved_mixes" ? mix.id : null);
    if (shareId) {
        const link = window.location.origin + window.location.pathname + "?mixId=" + shareId;
        openShareModalWithLink(mix.name, link);
        return;
    }

    // Modo invitado o mezcla local sin nube: compartir directamente con ?compartir=<base64>
    const stateToShare = mix.state || buildCurrentMixStateForShare();
    const link = buildCompactShareUrlFromState(stateToShare, mix.name || "Mezcla Local");
    openShareModalWithLink(mix.name || "Mezcla Local", link);
    showToast("Enlace directo generado para compartir por WhatsApp (sin requerir inicio de sesión).", "info");
}


function syncLitersFromUI() {
    const inputBatchVolume = document.getElementById("inputBatchVolume");
    const inputBatchVolumeValue = document.getElementById("inputBatchVolumeValue");
    const selectBatchVolumeUnit = document.getElementById("selectBatchVolumeUnit");
    if (!inputBatchVolumeValue || !selectBatchVolumeUnit || !inputBatchVolume) return;
    const rawVal = parseNumInput(inputBatchVolumeValue.value, 80);
    const val = rawVal > 0 ? rawVal : 80;
    const unit = selectBatchVolumeUnit.value;
    const liters = unit === "m3" ? val * 1000 : val;

    let exists = false;
    for (let i = 0; i < inputBatchVolume.options.length; i++) {
        if (parseFloat(inputBatchVolume.options[i].value) === liters) {
            exists = true;
            break;
        }
    }
    if (!exists) {
        const opt = document.createElement("option");
        opt.value = liters.toString();
        opt.text = liters >= 1000 ? `${(liters / 1000).toFixed(1)} m³` : `${liters} L`;
        inputBatchVolume.add(opt);
    }

    const originalValueProp = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    originalValueProp.set.call(inputBatchVolume, liters.toString());

    document.querySelectorAll(".btn-vol-badge").forEach(btn => {
        const bVal = parseFloat(btn.dataset.value);
        const bUnit = btn.dataset.unit;
        const bLiters = bUnit === "m3" ? bVal * 1000 : bVal;
        if (Math.abs(bLiters - liters) < 0.01) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });

    inputBatchVolume.dispatchEvent(new Event("change"));
}

function syncVolumeFields(liters) {
    const inputBatchVolume = document.getElementById("inputBatchVolume");
    const inputBatchVolumeValue = document.getElementById("inputBatchVolumeValue");
    const selectBatchVolumeUnit = document.getElementById("selectBatchVolumeUnit");
    
    const val = liters >= 1000 ? liters / 1000 : liters;
    const unit = liters >= 1000 ? "m3" : "L";
    
    if (inputBatchVolumeValue) inputBatchVolumeValue.value = val;
    if (selectBatchVolumeUnit) selectBatchVolumeUnit.value = unit;
    
    if (inputBatchVolume) {
        let exists = false;
        for (let i = 0; i < inputBatchVolume.options.length; i++) {
            if (parseFloat(inputBatchVolume.options[i].value) === liters) {
                exists = true;
                break;
            }
        }
        if (!exists) {
            const opt = document.createElement("option");
            opt.value = liters.toString();
            opt.text = liters >= 1000 ? `${(liters / 1000).toFixed(1)} m³` : `${liters} L`;
            inputBatchVolume.add(opt);
        }
        inputBatchVolume.value = liters.toString();
    }
    
    // Sync active class on badges
    document.querySelectorAll(".btn-vol-badge").forEach(btn => {
        const bVal = parseFloat(btn.dataset.value);
        const bUnit = btn.dataset.unit;
        const bLiters = bUnit === "m3" ? bVal * 1000 : bVal;
        if (Math.abs(bLiters - liters) < 0.01) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });
}

function restoreFullState(state) {
    if (!state) return;

    const restoredNorma = normalizeSharedNorma(state.norma || "CIRSOC_201");
    if (window.HormigonProjectConfig && typeof window.HormigonProjectConfig.setTabStandard === "function") {
        window.HormigonProjectConfig.setTabStandard("hormigon", normaToProjectStdCode(restoredNorma));
    }
    applyNormaUI(restoredNorma, { switchSieveSeries: false });

    if (state.structuralElement && document.getElementById("selectStructuralElement")) {
        document.getElementById("selectStructuralElement").value = state.structuralElement;
    }
    if (state.exposureClass && document.getElementById("selectExposureClass")) {
        document.getElementById("selectExposureClass").value = normalizeLegacyCirsocExposureSelectVal(state.exposureClass);
    }
    if (state.tipoHormigon && document.getElementById("selectCirsocConcreteType")) {
        document.getElementById("selectCirsocConcreteType").value = state.tipoHormigon;
    }
    if (Array.isArray(state.clasesExposicionCode21)) {
        setCode21ExposureClasses(state.clasesExposicionCode21);
    }
    if (state.compensarMermaFresco !== undefined && document.getElementById("chkCompensarMermaFresco")) {
        document.getElementById("chkCompensarMermaFresco").checked = Boolean(state.compensarMermaFresco);
    }

    const targetStrengthInput = document.getElementById("inputTargetStrength");
    const strengthSource = state.config?.manualStrength ?? state.concreteClass;
    if (targetStrengthInput && strengthSource !== undefined && strengthSource !== null && String(strengthSource).trim() !== "") {
        let val = strengthSource;
        if (typeof val === "string" && val.startsWith("H")) {
            val = CLASS_STRENGTHS[val] || parseInt(val.slice(1), 10) || 21;
        }
        targetStrengthInput.value = parseInt(val, 10) || 21;
    }

    const volSource = state.batchVolume ?? state.batchVolL;
    if (volSource !== undefined && volSource !== null && String(volSource).trim() !== "") {
        syncVolumeFields(parseNumInput(volSource, 80));
        if (state.batchVolumeUnit && document.getElementById("selectBatchVolumeUnit")) {
            document.getElementById("selectBatchVolumeUnit").value = state.batchVolumeUnit;
        }
    }

    currentClassIndex = state.currentClassIndex !== undefined ? state.currentClassIndex : 0;

    if (state.config) historyManager.config.restoreState(state.config);
    if (state.additives) historyManager.additives.restoreState(state.additives);
    if (state.lab) historyManager.lab.restoreState(state.lab);
    if (state.sieveStandard && typeof syncSieveStandardUI === "function") {
        syncSieveStandardUI(state.sieveStandard);
    }
    if (state.selectedMixLots && typeof aridosLotsStore !== "undefined") {
        aridosLotsStore.selectedMixLots = {
            arena: state.selectedMixLots.arena || "",
            gravilla: state.selectedMixLots.gravilla || "",
            grava: state.selectedMixLots.grava || "",
            grava2: state.selectedMixLots.grava2 || ""
        };
        if (typeof saveAridosLotsStore === "function") saveAridosLotsStore();
        if (typeof populateMixLotDropdowns === "function") populateMixLotDropdowns();
    }
    if (typeof updateActiveLotStatusBar === "function") updateActiveLotStatusBar();
    if (typeof updateProdActiveLotsBadge === "function") updateProdActiveLotsBadge();

    // Load quality iteration state
    currentMixIteration = state.currentMixIteration || 0;
    mixIterationHistory = state.mixIterationHistory || [];
    renderIterationHistoryTable();
    
    updateCounterUI();
    calculateAndUpdate();
}

function loadSavedMixByIndex(index) {
    const mix = savedMixes[index];
    if (!mix) return;
    
    activeSharedMixId = mix.id || "";
    activeSharedMixName = mix.name || "";
    
    if (mix.concreteClass === "Personalizado") {
        currentCustomName = mix.name;
    }
    restoreFullState(mix.state);
    
    // Restore location and weather
    if (mix.location && mix.weather) {
        lastLocationData = mix.location;
        lastWeatherData = mix.weather;
        const detailsDiv = document.getElementById("curingWeatherInfo");
        if (detailsDiv) {
            renderWeatherInfoInUI(lastLocationData, lastWeatherData);
        }
    } else {
        lastLocationData = { lat: null, lon: null, displayName: "" };
        lastWeatherData = null;
        const detailsDiv = document.getElementById("curingWeatherInfo");
        if (detailsDiv) {
            clearDomNode(detailsDiv);
            detailsDiv.appendChild(aridosEl("div", {
                style: { fontStyle: "italic", opacity: "0.6", textAlign: "center", padding: "40px 10px" },
                text: "Consulta las coordenadas o haz clic en el mapa para ver el clima y pronóstico detallado."
            }));
        }
        const alertsDiv = document.getElementById("curingWeatherAlertsBlock");
        if (alertsDiv) {
            clearDomNode(alertsDiv);
        }
    }
    
    showToast(`Mezcla "${mix.name}" cargada correctamente.`);
}

async function deleteSavedMixByIndex(index) {
    const mix = savedMixes[index];
    if (!mix) return;
    
    showChoiceModal(
        "Eliminar Mezcla",
        `¿Estás seguro de que deseas eliminar la mezcla "${mix.name}" del historial? Esta acción no se puede deshacer.`,
        "Cancelar",
        "Eliminar",
        async (confirmDelete) => {
            if (confirmDelete) {
                try {
                    const storeApi = window.HormigonHistoryStore;
                    if (storeApi && typeof storeApi.deleteMixFromCloudAsync === "function") {
                        await storeApi.deleteMixFromCloudAsync(mix);
                    } else if (currentUserSession && window.supabase && mix.id && typeof window.deleteMix === "function") {
                        await window.deleteMix(mix.id);
                    }
                    savedMixes.splice(index, 1);
                    saveSavedMixesToLocalStorage();
                    await loadSavedMixes();
                    showToast(`Mezcla "${mix.name}" eliminada del historial.`, "info");
                } catch (err) {
                    showToast("Error al eliminar la mezcla: " + (err?.message || "desconocido"), "error");
                }
            }
        }
    );
}

async function saveCurrentMix(onSaveSuccess) {
    const ELEMENT_SHORT_NAMES = {
        fund_pilotes: "Pilotes",
        fund_directas: "Fundaciones Directas",
        estructuras_elev: "Estructuras Elevadas",
        tabiques: "Tabiques",
        columnas_alta: "Columnas",
        pavimentos: "Pavimento",
        pisos_ind: "Piso Industrial",
        proyectado: "Shotcrete",
        clima_frio: "Clima Frío",
        clima_calido: "Clima Cálido",
        puentes: "Puente",
        relleno: "Hormigón Relleno",
        personalizado: "Mezcla"
    };
    
    const elemVal = document.getElementById("selectStructuralElement")?.value || "";
    const elemText = ELEMENT_SHORT_NAMES[elemVal] || "Mezcla";
    const strengthVal = document.getElementById("inputTargetStrength")?.value || "21";
    const baseName = `${elemText} H${strengthVal}`;
    
    // Find all mixes that match the baseName with a number suffix
    let maxNum = 0;
    const regex = new RegExp(`^${baseName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')} - (\\d{4})$`, "i");
    
    savedMixes.forEach(mix => {
        const match = String(mix.name || "").match(regex);
        if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxNum) {
                maxNum = num;
            }
        }
    });
    
    const nextNum = maxNum + 1;
    const formattedNum = String(nextNum).padStart(4, '0');
    const suggestedName = `${baseName} - ${formattedNum}`;
    
    const rawName = prompt("Ingresa el nombre para esta mezcla:", suggestedName);
    if (rawName === null) return;
    
    const name = rawName.trim() || "Mezcla Sin Nombre";
    const normaVal = getActiveNorma();
    const sieveStdVal = document.getElementById("selectSieveSeries")?.value || (normaVal === "CODE_21_UNE" ? "UNE" : "ASTM");
    
    const state = {
        structuralElement: document.getElementById("selectStructuralElement").value,
        exposureClass: document.getElementById("selectExposureClass").value,
        concreteClass: `H${document.getElementById("inputTargetStrength")?.value || 21}`,
        batchVolume: document.getElementById("inputBatchVolume").value,
        currentClassIndex: currentClassIndex,
        norma: normaVal,
        clasesExposicionCode21: Array.from(document.querySelectorAll(".code21-exp-chk:checked")).map(c => c.value),
        compensarMermaFresco: Boolean(document.getElementById("chkCompensarMermaFresco")?.checked ?? false),
        sieveStandard: sieveStdVal,
        selectedMixLots: (typeof aridosLotsStore !== "undefined" && aridosLotsStore.selectedMixLots)
            ? { ...aridosLotsStore.selectedMixLots }
            : { arena: "", gravilla: "", grava: "", grava2: "" },
        config: {
            ...historyManager.config.getState(),
            norma: normaVal
        },
        additives: historyManager.additives.getState(),
        lab: historyManager.lab.getState(),
        currentMixIteration: currentMixIteration,
        mixIterationHistory: mixIterationHistory
    };
    
    const concreteClass = `H${document.getElementById("inputTargetStrength")?.value || 21}`;
    const existingIdx = savedMixes.findIndex(m => String(m.name || "").toLowerCase() === name.toLowerCase());
    const existingMix = existingIdx !== -1 ? savedMixes[existingIdx] : null;

    const buildMixCandidate = (prevMix) => {
        const candidate = {
            id: prevMix?.id || `mix_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            cloud_id: prevMix?.cloud_id || null,
            legacy_saved_mix_id: prevMix?.legacy_saved_mix_id || (prevMix?.source === "saved_mixes" ? prevMix.id : null),
            source: prevMix?.source || "local",
            project_id: prevMix?.project_id || null,
            proyecto: prevMix?.proyecto || "Obra Personal",
            disciplina: "hormigon",
            name: name,
            concreteClass: concreteClass,
            norma: normaVal,
            config: state.config,
            savedDate: Date.now(),
            state: state,
            location: lastLocationData ? { ...lastLocationData } : { lat: null, lon: null, displayName: "" },
            weather: lastWeatherData ? { ...lastWeatherData } : null
        };
        return window.HormigonHistoryStore?.normalizeHormigonMix
            ? window.HormigonHistoryStore.normalizeHormigonMix(candidate)
            : candidate;
    };

    const executePersist = async (mixObj, overwriteIndex) => {
        try {
            const storeApi = window.HormigonHistoryStore;
            let finalMix = mixObj;
            let toastMsg = `Mezcla "${name}" guardada localmente.`;
            let toastType = "success";

            if (storeApi && typeof storeApi.saveMixToCloudAsync === "function") {
                const res = await storeApi.saveMixToCloudAsync(mixObj, { proyecto: mixObj.proyecto || "Obra Personal" });
                finalMix = res.mix || mixObj;
                if (res.storage === "cloud") {
                    activeSharedMixId = finalMix.cloud_id || finalMix.id;
                    toastMsg = `Mezcla "${name}" guardada en Supabase.`;
                } else if (res.storage === "local_fallback") {
                    toastMsg = res.notice || "Guardado localmente; pendiente de sincronizar";
                    toastType = "warning";
                } else {
                    toastMsg = res.notice || `Mezcla "${name}" guardada localmente en este navegador.`;
                    toastType = "info";
                }
            } else {
                finalMix.sync_status = "local";
            }

            if (overwriteIndex !== -1) {
                savedMixes[overwriteIndex] = finalMix;
            } else {
                savedMixes.unshift(finalMix);
            }
            saveSavedMixesToLocalStorage();
            currentCustomName = name;
            showToast(toastMsg, toastType);
            await loadSavedMixes();
            if (typeof onSaveSuccess === "function") {
                onSaveSuccess(name);
            }
        } catch (err) {
            showToast("Error al guardar la mezcla: " + (err?.message || "desconocido"), "error");
        }
    };

    if (existingMix) {
        showChoiceModal(
            "Sobrescribir Mezcla",
            `Ya existe una mezcla con el nombre "${name}". ¿Deseas sobrescribirla?`,
            "Cancelar",
            "Sobrescribir",
            (confirmOverwrite) => {
                if (confirmOverwrite) {
                    executePersist(buildMixCandidate(existingMix), existingIdx);
                }
            }
        );
    } else {
        await executePersist(buildMixCandidate(null), -1);
    }
}


function resetAppFields() {
    showChoiceModal(
        "Reiniciar Proyecto",
        "¿Estás seguro de que deseas reiniciar los campos del proyecto?\nSe restablecerán todos los parámetros excepto los del laboratorio.",
        "Cancelar",
        "Reiniciar",
        (confirmReset) => {
            if (confirmReset) {
                applyNormaUI("CIRSOC_201", { switchSieveSeries: true });
                setCode21ExposureClasses(["X0"]);
                if (document.getElementById("chkCompensarMermaFresco")) {
                    document.getElementById("chkCompensarMermaFresco").checked = false;
                }
                document.getElementById("selectStructuralElement").value = "";
                document.getElementById("selectExposureClass").value = "ninguna";
                document.getElementById("inputTargetStrength").value = "21";
                currentClassIndex = 3;
                document.getElementById("inputBatchVolume").value = "80";
                
                document.getElementById("selectDesignMethod").value = "bolomey";
                document.getElementById("selectCementCategory").value = "CPC40";
                document.getElementById("inputCustomCement").value = "350";
                document.getElementById("inputCustomWC").value = "0.45";
                document.getElementById("inputCustomBolomeyA").value = "13.0";
                if (typeof updateSieveSeriesAndSizes === "function") updateSieveSeriesAndSizes();
                document.getElementById("inputAirPercentage").value = "1.5";
                
                additives = [];
                renderAdditivesList();
                checkSikaFumeVisibility();
                
                document.getElementById("inputGpsCoords").value = "";
                normalizeForecastDateTimeSilent({ forceFuture: true });
                const gpsDetails = document.getElementById("curingWeatherInfo");
                if (gpsDetails) {
                    clearDomNode(gpsDetails);
                    gpsDetails.appendChild(aridosEl("div", {
                        style: { fontStyle: "italic", opacity: "0.6", textAlign: "center", padding: "40px 10px" },
                        text: "Consulta las coordenadas o haz clic en el mapa para ver el clima y pronóstico detallado."
                    }));
                }
                const gpsAlerts = document.getElementById("curingWeatherAlertsBlock");
                if (gpsAlerts) {
                    clearDomNode(gpsAlerts);
                }
                
                currentCustomName = "M-Personalizada";
                
                updateCounterUI();
                calculateAndUpdate();
                
                historyManager.config.undo = [];
                historyManager.config.redo = [];
                historyManager.config.lastState = historyManager.config.getState();
                
                historyManager.additives.undo = [];
                historyManager.additives.redo = [];
                historyManager.additives.lastState = historyManager.additives.getState();
                
                document.getElementById("inputSlumpMeasured").value = "";
                document.getElementById("inputQualityStrength7d").value = "";
                document.getElementById("inputQualityStrength28d").value = "";
                currentMixIteration = 0;
                mixIterationHistory = [];
                renderIterationHistoryTable();

                updateHistoryButtonsUI();
                
                showToast("Campos del proyecto reiniciados correctamente.", "info");
            }
        }
    );
}

function buildMemoryParagraphWithLines(lines, attrs = {}) {
    const p = aridosEl("p", { className: "calc-mem-text", ...attrs });
    lines.forEach((lineParts, idx) => {
        if (idx > 0) p.appendChild(document.createElement("br"));
        const parts = Array.isArray(lineParts) ? lineParts : [lineParts];
        parts.forEach((part) => {
            if (part === null || part === undefined || part === false) return;
            if (typeof part === "string" || typeof part === "number") {
                p.appendChild(document.createTextNode(String(part)));
            } else if (part instanceof Node) {
                p.appendChild(part);
            }
        });
    });
    return p;
}

function updatePrintCalcMemory(customName = null) {
    if (window.__printingGeotechReport) return;
    const calcDiv = document.getElementById("printCalcMemory");
    if (!calcDiv) return;
    
    const concreteClass = "H" + (document.getElementById("inputTargetStrength")?.value || "21");
    const exposureVal = document.getElementById("selectExposureClass")?.value || "ninguna";
    const elementVal = document.getElementById("selectStructuralElement")?.value || "";
    const designMethod = document.getElementById("selectDesignMethod")?.value || "bolomey";
    const cementCategory = document.getElementById("selectCementCategory")?.value || "CPC40";
    const maxSieve = Math.max(1.0, parseNumInput(document.getElementById("inputMaxSieveSize")?.value, 19.0));
    const airPct = Math.max(0.0, parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5));
    
    const strengthVals = getStrengthValuesForClass(concreteClass);
    const fce = strengthVals.fce;
    const fcm = strengthVals.fcm;
    
    const customWC = Math.max(0.10, parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45));
    
    const getSlotHumidityInfo = (slot, moistInputId, densInputId) => {
        const heq = Math.max(0.0, parseNumInput(document.getElementById(moistInputId)?.value, 0.0));
        const dens = Math.max(0.0, parseNumInput(document.getElementById(densInputId)?.value, 0.0));
        const lotCode = (typeof aridosLotsStore !== "undefined" && aridosLotsStore.selectedMixLots)
            ? aridosLotsStore.selectedMixLots[slot] : "";
        const lotObj = (lotCode && typeof findAggregateLotByCode === "function") ? findAggregateLotByCode(lotCode) : null;
        let hpct = (lotObj && lotObj.metrics && lotObj.metrics.humidityPct !== null && lotObj.metrics.humidityPct !== undefined)
            ? Number(lotObj.metrics.humidityPct)
            : (dens > 0 ? (heq / dens) * 100.0 : 0.0);
        if (!Number.isFinite(hpct) || hpct < 0) hpct = 0.0;
        return { pct: hpct, heq };
    };

    const sandHum = getSlotHumidityInfo("arena", "moistSand", "densSand");
    const sandAbsorption = Math.max(0.0, parseNumInput(document.getElementById("absSand")?.value, 0.0));

    const gravillaHum = getSlotHumidityInfo("gravilla", "moistGravilla", "densGravilla");
    const gravillaAbsorption = Math.max(0.0, parseNumInput(document.getElementById("absGravilla")?.value, 0.0));

    const selectNumAgg = document.getElementById("selectNumAggregates");
    const numAgg = selectNumAgg ? (parseInt(selectNumAgg.value, 10) || 3) : 3;

    let gravaHum = { pct: 0.0, heq: 0.0 };
    let gravaAbsorption = 0.0;
    let grava2Hum = { pct: 0.0, heq: 0.0 };
    let grava2Absorption = 0.0;
    if (numAgg === 4) {
        gravaHum = getSlotHumidityInfo("grava", "moistGrava", "densGrava");
        gravaAbsorption = Math.max(0.0, parseNumInput(document.getElementById("absGrava")?.value, 0.0));

        grava2Hum = getSlotHumidityInfo("grava2", "moistGrava2", "densGrava2");
        grava2Absorption = Math.max(0.0, parseNumInput(document.getElementById("absGrava2")?.value, 0.0));
    } else if (numAgg === 3) {
        gravaHum = getSlotHumidityInfo("grava", "moistGrava", "densGrava");
        gravaAbsorption = Math.max(0.0, parseNumInput(document.getElementById("absGrava")?.value, 0.0));
    }
    
    const resCementText = document.getElementById("resCement")?.innerText || "0";
    const resCementPerM3Text = document.getElementById("resCementPerM3")?.innerText || "0";
    const resWaterCorrectedText = document.getElementById("resWaterCorrected")?.innerText || "0.00";
    const resWaterTheoreticalText = document.getElementById("resWaterTheoretical")?.innerText || "0.00";
    const resSandText = document.getElementById("resSand")?.innerText || "0.0";
    const resSandRatioText = document.getElementById("resSandRatio")?.innerText || "0.0";
    const resGravillaText = document.getElementById("resGravilla")?.innerText || "0.0";
    const resGravillaRatioText = document.getElementById("resGravillaRatio")?.innerText || "0.0";
    const resGravaText = document.getElementById("resGrava")?.innerText || "0.0";
    const resGravaRatioText = document.getElementById("resGravaRatio")?.innerText || "0.0";
    const resGrava2Text = document.getElementById("resGrava2")?.innerText || "0.0";
    const resGrava2RatioText = document.getElementById("resGrava2Ratio")?.innerText || "0.0";
    
    const resSlumpText = document.getElementById("resSlump")?.innerText || "0.0";
    const batchVolVal = Math.max(1.0, parseNumInput(document.getElementById("inputBatchVolume")?.value, 80.0));
    
    const normEnvMem = getActiveNormativeEnvelope();
    const maxAllowedWC = normEnvMem.maxWC;
    const activeTabStdMem = window.HormigonProjectConfig?.getTabStandard?.("hormigon") || (normEnvMem.norma === "CODE_21_UNE" ? "ES" : "AR");
    const normProfileLabel = activeTabStdMem === "ES"
        ? "Código Estructural 2021 (UNE-EN)"
        : (activeTabStdMem === "US" ? "ACI 211.1 / ACI 318 (ASTM)" : "CIRSOC 200-24 / 201-25 (IRAM / ASTM)");
    const exposureLabelMem = `${normEnvMem.clases.join("+")} (${normProfileLabel})`;
    
    const classLabel = concreteClass === "Personalizado" ? currentCustomName : concreteClass;
    
    // Sección 3 alineada con el motor real (Abrams + K estándar/calibrada + corrección de aire)
    const K = (window.CEMENT_K && window.CEMENT_K[cementCategory]) || 96;
    const airCorr = Math.max(0.40, 1 - 0.05 * Math.max(0, airPct - 1.5));
    const fcm_cemento = Math.max(1.0, fcm / (1.20 * airCorr));
    const wc_abrams = Math.max(0.30, Math.min(0.85, Math.log(K / fcm_cemento) / Math.log(8.5)));
    
    let additivesListText = "Ninguno";
    const activeReductions = [];
    additives.forEach(add => {
        const dose = parseNumInput(add.dosage, 0);
        if (dose > 0) {
            const spec = PREDEFINED_ADDITIVES[add.typeKey];
            if (spec) {
                const red = spec.getReduction(dose);
                activeReductions.push(`${spec.name} (${dose}%): -${red.toFixed(1)}%`);
            }
        }
    });
    if (activeReductions.length > 0) {
        additivesListText = activeReductions.join(", ");
    }
    
    const safeBatchVol = Math.max(1.0, batchVolVal);
    const cementPerM3Val = Math.max(0.0, parseNumInput(resCementPerM3Text, 0.0));
    const waterDemandPerM3 = Math.max(0.0, parseNumInput(resWaterTheoreticalText, 0.0)) * (1000.0 / safeBatchVol);
    const densCement = Math.max(1.0, parseNumInput(document.getElementById("densCement")?.value, 1400.0));
    const coefCement = Math.max(0.05, parseNumInput(document.getElementById("coefCement")?.value, 0.47));
    const densSand = Math.max(1.0, parseNumInput(document.getElementById("densSand")?.value, 1650.0));
    const coefSand = Math.max(0.05, parseNumInput(document.getElementById("coefSand")?.value, 0.63));
    
    const densGravilla = Math.max(1.0, parseNumInput(document.getElementById("densGravilla")?.value, 1600.0));
    const coefGravilla = Math.max(0.05, parseNumInput(document.getElementById("coefGravilla")?.value, 0.51));
    
    const densGrava = Math.max(1.0, parseNumInput(document.getElementById("densGrava")?.value, 1600.0));
    const coefGrava = Math.max(0.05, parseNumInput(document.getElementById("coefGrava")?.value, 0.51));
    
    const densGrava2 = Math.max(1.0, parseNumInput(document.getElementById("densGrava2")?.value, 1600.0));
    const coefGrava2 = Math.max(0.05, parseNumInput(document.getElementById("coefGrava2")?.value, 0.51));

    const cementDensitySolid = densCement / (Math.max(0.1, coefCement) * 1000);
    const sandDensitySolid = densSand / (Math.max(0.1, coefSand) * 1000);
    const gravillaDensitySolid = densGravilla / (Math.max(0.1, coefGravilla) * 1000);
    const stoneDensitySolid = densGrava / (Math.max(0.1, coefGrava) * 1000);
    const grava2DensitySolid = densGrava2 / (Math.max(0.1, coefGrava2) * 1000);
    
    const volCement = (cementPerM3Val / densCement) * coefCement * 1000;
    const volWater = waterDemandPerM3;
    const volAir = airPct * 10;
    
    let volAdditives = 0;
    additives.forEach(add => {
        const dose = parseNumInput(add.dosage, 0);
        if (dose > 0) {
            const spec = PREDEFINED_ADDITIVES[add.typeKey] || {};
            const basis = add.dosageBasis || spec.dosageBasis || "cement";
            const baseWeightPerM3 = (basis === "water") ? waterDemandPerM3 : cementPerM3Val;
            const addWeight = baseWeightPerM3 * (dose / 100);
            const addDens = Math.max(0.1, parseNumInput(add.density, 1.0));
            volAdditives += addWeight / addDens;
        }
    });
    
    const volAggregates = Math.max(0, 1000 - (volCement + volWater + volAir + volAdditives));
    
    const sRatio = Math.max(0, parseNumInput(resSandRatioText, 0)) / 100;
    const gRatio = Math.max(0, parseNumInput(resGravillaRatioText, 0)) / 100;
    const G_Ratio = Math.max(0, parseNumInput(resGravaRatioText, 0)) / 100;
    const G2_Ratio = Math.max(0, parseNumInput(resGrava2RatioText, 0)) / 100;
    
    const volSand = volAggregates * sRatio;
    const volGravilla = volAggregates * gRatio;
    const volGrava = volAggregates * G_Ratio;
    const volGrava2 = volAggregates * G2_Ratio;
    
    const drySandPerM3 = (volSand / 1000 / coefSand) * densSand;
    const dryGravillaPerM3 = (volGravilla / 1000 / coefGravilla) * densGravilla;
    const dryGravaPerM3 = (volGrava / 1000 / coefGrava) * densGrava;
    const dryGrava2PerM3 = (volGrava2 / 1000 / coefGrava2) * densGrava2;
    
    let methodNice = "Bolomey";
    if (designMethod === "fuller") methodNice = "Fuller";
    else if (designMethod === "delapena" || designMethod === "la_pena") methodNice = "De la Peña";
    else if (designMethod === "aci") methodNice = "ACI 211.1 (Volúmenes Absolutos)";
    else if (designMethod === "larrard") methodNice = "Larrard (LPDM — Empaquetamiento Compresible)";

    const simId = (typeof customName === "string" && customName.trim())
        ? customName.trim()
        : (currentCustomName || `MIX-${Math.floor(Math.random() * 100000)}`);

    clearDomNode(calcDiv);

    const printLogoNode = window.HormigonPrintManager?.createPrintLogoSvg?.({ width: 232, height: 48 });
    if (printLogoNode) {
        calcDiv.appendChild(aridosEl("div", { style: { display: "flex", justifyContent: "center", marginBottom: "6px" } }, [printLogoNode]));
    }
    calcDiv.appendChild(aridosEl("div", { className: "soil-report-brand", style: { textAlign: "center", fontSize: "0.78rem", fontWeight: "700", letterSpacing: "0.02em", color: "#334155", marginBottom: "4px" }, text: "hormigonia.com" }));
    calcDiv.appendChild(aridosEl("h1", {
        className: "calc-mem-title",
        text: "Memoria de Cálculo de Dosificación de Hormigón"
    }));
    calcDiv.appendChild(buildMemoryParagraphWithLines([
        [aridosEl("strong", { text: `${normProfileLabel} · Clase ${classLabel}` })],
        [`Fecha del Reporte: ${new Date().toLocaleString("es-AR")} | ID de Simulación: ${simId}`]
    ], {
        className: "",
        style: { fontSize: "0.85rem", color: "#475569", marginBottom: "22px", borderBottom: "2px solid #0f172a", paddingBottom: "10px", textAlign: "center" }
    }));

    // Sección 1
    const lotsSummary = typeof getActiveMixLotsSummaryText === "function" ? getActiveMixLotsSummaryText() : "Valores base estándar";
    const sec1Rows = [
        ["Perfil Normativo:", normProfileLabel],
        ["Clase de Hormigón:", String(classLabel)],
        ["Elemento Estructural:", elementVal ? elementVal.toUpperCase() : "General"],
        ["Exposición Ambiental:", exposureLabelMem],
        ["Metodología de Curvas:", methodNice],
        ["Tipo de Cemento:", `${cementCategory} (K=${K})`],
        ["Lotes de Áridos Activos:", lotsSummary],
        ["Diámetro Máx. Árido (D):", `${maxSieve} mm`],
        ["Contenido de Aire:", `${airPct.toFixed(1)}%`]
    ];
    const sec1Table = aridosEl("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", margin: "12px 0" } }, [
        aridosEl("thead", {}, [
            aridosEl("tr", {}, [
                aridosEl("th", { style: { width: "50%" }, text: "Parámetro de Diseño" }),
                aridosEl("th", { style: { width: "50%" }, text: "Valor Adoptado / Especificado" })
            ])
        ]),
        aridosEl("tbody", {}, sec1Rows.map(([k, v]) => aridosEl("tr", {}, [
            aridosEl("td", {}, [aridosEl("strong", { text: k })]),
            aridosEl("td", { text: v })
        ])))
    ]);
    calcDiv.appendChild(aridosEl("div", { className: "calc-mem-section" }, [
        aridosEl("h2", { className: "calc-mem-subtitle", text: "1. Criterios de Diseño y Datos de Entrada" }),
        aridosEl("p", {
            className: "calc-mem-text",
            text: `El diseño de la mezcla se realiza bajo el perfil ${normProfileLabel} mediante balance de volúmenes absolutos y optimización del esqueleto granular (${methodNice}).`
        }),
        sec1Table
    ]));

    // Slot de Lotes de Áridos
    const lotsSlot = aridosEl("div", { id: "printCalcMemoryLotsSlot" });
    if (typeof buildMixLotsMemorySectionNode === "function") {
        lotsSlot.appendChild(buildMixLotsMemorySectionNode(numAgg));
    }
    calcDiv.appendChild(lotsSlot);

    // Sección 2
    calcDiv.appendChild(aridosEl("div", { className: "calc-mem-section" }, [
        aridosEl("h2", { className: "calc-mem-subtitle", text: "2. Análisis Estadístico y Resistencia Objetivo" }),
        aridosEl("p", {
            className: "calc-mem-text",
            text: "Para garantizar que la resistencia característica especificada ($f'_{c}$) sea superada por el 95% de los ensayos, se calcula la resistencia media objetivo ($f'_{cm}$) según la recomendación del reglamento CIRSOC 200-24 / 201-25 y ACI 318 adoptando una desviación estándar esperada $S = 4.0\\text{ MPa}$ para un control riguroso:"
        }),
        aridosEl("div", { className: "calc-mem-equation", text: "$$f'_{cm} = f'_{c} + 1.65 \\cdot S$$" }),
        buildMemoryParagraphWithLines([
            ["• Resistencia Característica Especificada ($f'_{c}$): ", aridosEl("strong", { text: `$${fce.toFixed(1)}\\text{ MPa}$` })],
            ["• Desviación Estándar de Control ($S$): ", aridosEl("strong", { text: "$4.0\\text{ MPa}$" })],
            ["• Resistencia de Diseño Objetivo ($f'_{cm}$): ", aridosEl("strong", { text: `$${fce.toFixed(1)}\\text{ MPa} + 1.65 \\cdot 4.0\\text{ MPa} = $${fcm.toFixed(1)}\\text{ MPa}$` })]
        ])
    ]));

    // Sección 3
    calcDiv.appendChild(aridosEl("div", { className: "calc-mem-section" }, [
        aridosEl("h2", { className: "calc-mem-subtitle", text: "3. Relación Agua/Cemento (A/C)" }),
        aridosEl("p", {
            className: "calc-mem-text",
            text: "Calculada por la Ley de Abrams para la resistencia mecánica del hormigón según el tipo de cemento (constante K), y corregida por el contenido de aire atrapado o incorporado:"
        }),
        aridosEl("div", {
            className: "calc-mem-equation",
            text: "$$\\frac{w}{c} = \\frac{\\ln\\left(\\frac{K}{f'_{cm} / (1.20 \\cdot \\max(0.40, 1 - 0.05 \\cdot \\max(0, \\text{Aire} - 1.5)))}\\right)}{\\ln(8.5)}$$"
        }),
        buildMemoryParagraphWithLines([
            ["• Factor de Corrección por Aire: ", aridosEl("strong", { text: `$${airCorr.toFixed(2)}$ (${airPct.toFixed(1)}% aire)` })],
            ["• Resistencia Equivalente sobre Matriz Cementicia ($f'_{cm,corr}$): ", aridosEl("strong", { text: `$${fcm_cemento.toFixed(2)}\\text{ MPa}$` })],
            ["• Relación A/C Teórica por Resistencia (Abrams): ", aridosEl("strong", { text: `$${wc_abrams.toFixed(2)}$` })],
            ["• Relación A/C Máxima por Exposición (Durabilidad): ", aridosEl("strong", { text: `$${maxAllowedWC.toFixed(2)}$` })],
            [aridosEl("strong", { text: "• Relación Agua/Cemento Adoptada Final: " }), aridosEl("strong", { text: `$${customWC.toFixed(2)}$` }), " (criterio gobernante entre resistencia, durabilidad y ajuste manual)."]
        ])
    ]));

    // Sección 4
    const totalDryM3 = cementPerM3Val + waterDemandPerM3 + drySandPerM3 + dryGravillaPerM3 + (numAgg >= 3 ? dryGravaPerM3 : 0) + (numAgg === 4 ? dryGrava2PerM3 : 0);
    const totalVolL = volCement + volWater + volAir + volAdditives + volAggregates;
    const sec4Rows = [
        [`Cemento (${cementCategory})`, "-", `${volCement.toFixed(1)} L`, cementDensitySolid.toFixed(2), `${cementPerM3Val.toFixed(0)} kg`],
        ["Agua de Diseño", "-", `${waterDemandPerM3.toFixed(1)} L`, "1.00", `${waterDemandPerM3.toFixed(1)} kg`],
        ["Aire Atrapado", "-", `${volAir.toFixed(1)} L`, "-", "-"],
        ["Aditivos Químicos", "-", `${volAdditives.toFixed(1)} L`, "-", "-"],
        ["Arena Fina", `${resSandRatioText}%`, `${volSand.toFixed(1)} L`, sandDensitySolid.toFixed(2), `${drySandPerM3.toFixed(1)} kg`],
        [numAgg === 2 ? "Piedra (Árido Grueso)" : "Gravilla (Árido Grueso 1)", `${resGravillaRatioText}%`, `${volGravilla.toFixed(1)} L`, gravillaDensitySolid.toFixed(2), `${dryGravillaPerM3.toFixed(1)} kg`]
    ];
    if (numAgg === 3) {
        sec4Rows.push(["Grava (Árido Grueso 2)", `${resGravaRatioText}%`, `${volGrava.toFixed(1)} L`, stoneDensitySolid.toFixed(2), `${dryGravaPerM3.toFixed(1)} kg`]);
    } else if (numAgg === 4) {
        sec4Rows.push(["Grava 1 (Árido Grueso 2)", `${resGravaRatioText}%`, `${volGrava.toFixed(1)} L`, stoneDensitySolid.toFixed(2), `${dryGravaPerM3.toFixed(1)} kg`]);
        sec4Rows.push(["Grava 2 (Árido Grueso 3)", `${resGrava2RatioText}%`, `${volGrava2.toFixed(1)} L`, grava2DensitySolid.toFixed(2), `${dryGrava2PerM3.toFixed(1)} kg`]);
    }

    const sec4Tbody = aridosEl("tbody", {}, [
        ...sec4Rows.map(([comp, prop, vol, dens, dry]) => aridosEl("tr", {}, [
            aridosEl("td", {}, [aridosEl("strong", { text: comp })]),
            aridosEl("td", { text: prop }),
            aridosEl("td", { text: vol }),
            aridosEl("td", { text: dens }),
            aridosEl("td", { text: dry })
        ])),
        aridosEl("tr", { style: { fontWeight: "bold", backgroundColor: "#f8fafc" } }, [
            aridosEl("td", { text: "Total Mezcla" }),
            aridosEl("td", { text: "100%" }),
            aridosEl("td", { text: `${totalVolL.toFixed(1)} L` }),
            aridosEl("td", { text: "-" }),
            aridosEl("td", { text: `${totalDryM3.toFixed(1)} kg/m³` })
        ])
    ]);

    calcDiv.appendChild(aridosEl("div", { className: "calc-mem-section", style: { pageBreakBefore: "always" } }, [
        aridosEl("h2", { className: "calc-mem-subtitle", text: "4. Volúmenes Absolutos de Mezcla (por m³ de Hormigón Fresco)" }),
        aridosEl("p", {
            className: "calc-mem-text",
            text: "Se calcula la composición del pastón unitario resolviendo la ecuación de volúmenes absolutos para un volumen consolidado total de 1000 Litros de hormigón fresco:"
        }),
        aridosEl("div", {
            className: "calc-mem-equation",
            text: "$$V_{\\text{agregados}} = 1000\\text{ L} - \\left( V_{\\text{cemento}} + V_{\\text{agua}} + V_{\\text{aire}} + V_{\\text{aditivos}} \\right)$$"
        }),
        aridosEl("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", margin: "12px 0" } }, [
            aridosEl("thead", {}, [
                aridosEl("tr", {}, [
                    aridosEl("th", { text: "Componente" }),
                    aridosEl("th", { text: "Proporción (%)" }),
                    aridosEl("th", { text: "Volumen Absoluto (L/m³)" }),
                    aridosEl("th", { text: "Densidad Real (kg/L)" }),
                    aridosEl("th", { text: "Peso Seco Unitario (kg/m³)" })
                ])
            ]),
            sec4Tbody
        ])
    ]));

    // Sección 5
    const sec5AggRows = [
        ["Cemento", "-", "-", `${cementPerM3Val.toFixed(0)}`, `${resCementText} kg`],
        ["Arena Fina", `${sandHum.pct.toFixed(1)}% (${sandHum.heq.toFixed(1)} kg/m³)`, `${sandAbsorption.toFixed(2)}%`, drySandPerM3.toFixed(1), `${resSandText} kg`],
        [numAgg === 2 ? "Piedra" : "Gravilla", `${gravillaHum.pct.toFixed(1)}% (${gravillaHum.heq.toFixed(1)} kg/m³)`, `${gravillaAbsorption.toFixed(2)}%`, dryGravillaPerM3.toFixed(1), `${resGravillaText} kg`]
    ];
    if (numAgg === 3) {
        sec5AggRows.push(["Grava", `${gravaHum.pct.toFixed(1)}% (${gravaHum.heq.toFixed(1)} kg/m³)`, `${gravaAbsorption.toFixed(2)}%`, dryGravaPerM3.toFixed(1), `${resGravaText} kg`]);
    } else if (numAgg === 4) {
        sec5AggRows.push(["Grava 1", `${gravaHum.pct.toFixed(1)}% (${gravaHum.heq.toFixed(1)} kg/m³)`, `${gravaAbsorption.toFixed(2)}%`, dryGravaPerM3.toFixed(1), `${resGravaText} kg`]);
        sec5AggRows.push(["Grava 2", `${grava2Hum.pct.toFixed(1)}% (${grava2Hum.heq.toFixed(1)} kg/m³)`, `${grava2Absorption.toFixed(2)}%`, dryGrava2PerM3.toFixed(1), `${resGrava2Text} kg`]);
    }

    const sec5Tbody = aridosEl("tbody", {}, [
        ...sec5AggRows.map(([mat, hum, abs, dry, batch]) => aridosEl("tr", {}, [
            aridosEl("td", {}, [aridosEl("strong", { text: mat })]),
            aridosEl("td", { text: hum }),
            aridosEl("td", { text: abs }),
            aridosEl("td", { text: dry }),
            aridosEl("td", {}, [aridosEl("strong", { text: batch })])
        ])),
        aridosEl("tr", { style: { fontWeight: "bold", backgroundColor: "#f8fafc" } }, [
            aridosEl("td", { text: "Agua de Amasado Neta" }),
            aridosEl("td", {
                colspan: "2",
                style: { textAlign: "center", fontWeight: "normal", fontSize: "0.75rem" },
                text: "Ajustada por humedad libre de áridos"
            }),
            aridosEl("td", { text: waterDemandPerM3.toFixed(1) }),
            aridosEl("td", {}, [aridosEl("strong", { text: `${resWaterCorrectedText} L` })])
        ])
    ]);

    calcDiv.appendChild(aridosEl("div", { className: "calc-mem-section" }, [
        aridosEl("h2", { className: "calc-mem-subtitle", text: `5. Dosificación Real y Ajuste por Humedad del Árido (Bachada de ${safeBatchVol} L)` }),
        aridosEl("p", {
            className: "calc-mem-text",
            text: "Los agregados en la obra contienen agua libre superficial y capacidad de absorción. Se corrigen los pesos secos unitarios a pesos húmedos de balanza para cargar en la mezcladora, descontando del agua de amasado el aporte de agua libre superficial de los áridos:"
        }),
        aridosEl("div", {
            className: "calc-mem-equation",
            text: "$$\\text{Agua Aportada} = \\text{Peso Seco} \\cdot \\frac{\\text{Humedad} - \\text{Absorción}}{100}$$"
        }),
        aridosEl("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", margin: "12px 0" } }, [
            aridosEl("thead", {}, [
                aridosEl("tr", {}, [
                    aridosEl("th", { text: "Material" }),
                    aridosEl("th", { text: "Humedad (% / kg/m³)" }),
                    aridosEl("th", { text: "Absorción (%)" }),
                    aridosEl("th", { text: "Peso Seco Unitario (kg/m³)" }),
                    aridosEl("th", { text: `Peso Húmedo Final por Bachada (${safeBatchVol} L)` })
                ])
            ]),
            sec5Tbody
        ]),
        buildMemoryParagraphWithLines([
            ["* Aditivos químicos cargados: ", aridosEl("strong", { text: additivesListText }), "."],
            ["* Consistencia del hormigón estimada: ", aridosEl("strong", { text: `${resSlumpText} cm` }), " (Asentamiento de cono de Abrams)."],
            ["* Soporte al Usuario: ", aridosEl("strong", { text: "hormixia@gmail.com" })]
        ], { style: { fontSize: "0.8rem", marginTop: "15px", color: "#555" } })
    ]));

    // Snapshot PNG de la Curva Granulométrica / Compacidad (#sieveChart)
    const sieveCanvasMem = document.getElementById("sieveChart");
    if (sieveCanvasMem && sieveCanvasMem.width > 0 && sieveCanvasMem.height > 0) {
        const sieveImgUrl = window.HormigonPrintManager?.snapshotChartForPrint?.(sieveCanvasMem)
            || window.HormigonPrintManager?.canvasToWhitePngDataUrl?.(sieveCanvasMem);
        if (sieveImgUrl) {
            calcDiv.appendChild(aridosEl("figure", { className: "soil-report-figure opt-print-keep-together" }, [
                aridosEl("figcaption", { text: `Curva Granulométrica / Compacidad de la Mezcla (${methodNice} — ${normProfileLabel})` }),
                aridosEl("img", {
                    src: sieveImgUrl,
                    alt: "Curva granulométrica de la mezcla de hormigón",
                    className: "soil-report-chart-img"
                })
            ]));
        }
    }

    // Sección 6: Trazabilidad Huella de Carbono (GWP A1-A3) y Posicionamiento EPD
    const carbonEval = window.HormigonCarbonCard?.getLastEvaluation?.() || null;
    if (carbonEval && carbonEval.data) {
        const cd = carbonEval.data;
        const cem = cd.cemento || {};
        const bench = cd.benchmark_epd || {};
        const desg = cd.desglose || {};
        const sem = cd.semaforo || {};
        const diffVal = Number(bench.diferencia_vs_mediana_pct || 0);
        const diffStr = `${diffVal > 0 ? "+" : ""}${diffVal.toFixed(1)}%`;
        const isLc3 = String(cem.codigo || "").toUpperCase() === "LC3" || String(cementCategory || "").toUpperCase() === "LC3";

        const sec6Children = [
            aridosEl("h2", { className: "calc-mem-subtitle", text: "6. Huella de Carbono (GWP A1–A3) y Posicionamiento EPD" }),
            aridosEl("p", {
                className: "calc-mem-text",
                text: `Base comparativa: ${Number(bench.n_mezclas || 0).toLocaleString("es-AR")} mezclas de clase ${bench.clase || "—"} dentro de la referencia de 35.755 EPD de hormigón estructural a 28 días (etapas A1–A3, kg CO₂-eq/m³). Origen del cálculo: ${cd.gwp_origen || "Factores IRAM 50000 + A1-A3"}.`
            }),
            aridosEl("p", {
                className: "calc-mem-text",
                text: `Trazabilidad IRAM 50000: ${cem.codigo || "CPC"} — ${cem.nombre || "Cemento"} (Factor aplicado: ${cem.factor_aplicado_kg_co2_por_kg ?? "—"} kg CO₂-eq/kg; Clínker típico: ${cem.clinker_pct_tipico || "—"}) · Perfil acarreo A2–A3: ${cd.perfil_transporte || "medio"}.`
            }),
            aridosEl("div", {
                className: "opt-print-bw-verdict",
                text: `Dictamen Ambiental (${bench.clase || "—"}): ${sem.etiqueta || "Evaluado"} · ${diffStr} vs. Mediana P50 (${bench.p50_mediana ?? "—"} kg CO₂-eq/m³) · Intensidad: ${cd.intensidad_kg_co2_por_mpa ?? "—"} kg CO₂/MPa`
            }),
            aridosEl("div", { className: "opt-print-bw-scale" }, [
                aridosEl("div", {}, [
                    aridosEl("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Bajo Carbono (P20)" }),
                    aridosEl("strong", { text: `${bench.p20_bajo_carbono ?? "—"} kg CO₂/m³` })
                ]),
                aridosEl("div", {}, [
                    aridosEl("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Mediana Mercado (P50)" }),
                    aridosEl("strong", { text: `${bench.p50_mediana ?? "—"} kg CO₂/m³` })
                ]),
                aridosEl("div", {}, [
                    aridosEl("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Alto Carbono (P80)" }),
                    aridosEl("strong", { text: `${bench.p80_alto_carbono ?? "—"} kg CO₂/m³` })
                ]),
                aridosEl("div", {}, [
                    aridosEl("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Mezcla Evaluada (GWP)" }),
                    aridosEl("strong", { text: `${cd.gwp_kg_co2_m3 ?? "—"} kg CO₂/m³` })
                ])
            ]),
            aridosEl("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "0.82rem", margin: "10px 0" } }, [
                aridosEl("thead", {}, [
                    aridosEl("tr", {}, [
                        aridosEl("th", { text: "Etapa A1 Cemento" }),
                        aridosEl("th", { text: "Etapa A1 Adiciones SCM" }),
                        aridosEl("th", { text: "Etapa A1 Áridos/Agua/Adit." }),
                        aridosEl("th", { text: "Etapas A2–A3 Transporte/Planta" }),
                        aridosEl("th", { text: "Total GWP (A1–A3)" })
                    ])
                ]),
                aridosEl("tbody", {}, [
                    aridosEl("tr", {}, [
                        aridosEl("td", { text: `${desg.a1_cemento ?? "—"} kg` }),
                        aridosEl("td", { text: `${desg.a1_adiciones ?? "—"} kg` }),
                        aridosEl("td", { text: `${desg.a1_aridos_agua_aditivos ?? "—"} kg` }),
                        aridosEl("td", { text: `${desg.a2_a3_transporte_planta ?? "—"} kg` }),
                        aridosEl("td", {}, [aridosEl("strong", { text: `${cd.gwp_kg_co2_m3 ?? "—"} kg CO₂-eq/m³` })])
                    ])
                ])
            ])
        ];

        if (isLc3) {
            sec6Children.push(
                aridosEl("div", {
                    className: "opt-print-bw-referencial",
                    text: "[AVISO DE TRAZABILIDAD ML] Para cemento LC3 (arcilla calcinada y caliza), el diseño estructural se rige por Ley de Abrams y calibración local de planta; cualquier estimación experimental ML (dataset Yeh/UCI, entrenado solo con Portland, escoria y ceniza volante) es estrictamente referencial."
                })
            );
        }

        calcDiv.appendChild(
            aridosEl(
                "div",
                {
                    className: "calc-mem-section opt-print-keep-together",
                    style: { breakInside: "avoid", pageBreakInside: "avoid" }
                },
                sec6Children
            )
        );
    }

    calcDiv.appendChild(
        aridosEl("footer", { className: "print-validation-disclaimer" }, [
            aridosEl("strong", { text: "Aviso técnico y validación obligatoria: " }),
            "HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra."
        ])
    );

    // Render mathematical formulas using KaTeX (lazy-loaded if not yet present)
    const katexOpts = {
        delimiters: [
            {left: '$$', right: '$$', display: true},
            {left: '$', right: '$', display: false}
        ],
        throwOnError: false
    };
    if (window.renderMathInElement) {
        window.renderMathInElement(calcDiv, katexOpts);
    } else if (window.HormigonLazyInit?.ensureKatexLoaded) {
        window.HormigonLazyInit.ensureKatexLoaded().then((renderFn) => {
            if (typeof renderFn === "function") {
                renderFn(calcDiv, katexOpts);
            }
        });
    }
}

function clearDomNode(node) {
    if (!node) return;
    while (node.firstChild) {
        node.removeChild(node.firstChild);
    }
}

function aridosEl(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === "object") {
        for (const [key, val] of Object.entries(attrs)) {
            if (val === undefined || val === null || val === false) continue;
            if (key === "className") {
                node.className = String(val);
            } else if (key === "text") {
                node.textContent = String(val);
            } else if (key === "style" && typeof val === "object") {
                Object.assign(node.style, val);
            } else if (key === "style" && typeof val === "string") {
                node.setAttribute("style", val);
            } else if (key === "dataset" && typeof val === "object") {
                for (const [dk, dv] of Object.entries(val)) {
                    if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
                }
            } else if (key.startsWith("on") && typeof val === "function") {
                node.addEventListener(key.slice(2).toLowerCase(), val);
            } else if (key === "checked" || key === "disabled" || key === "selected") {
                node[key] = Boolean(val);
            } else if (key === "value") {
                node.value = String(val);
            } else {
                node.setAttribute(key, val === true ? "" : String(val));
            }
        }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
        if (child === null || child === undefined || child === false) continue;
        if (typeof child === "string" || typeof child === "number") {
            node.appendChild(document.createTextNode(String(child)));
        } else if (child instanceof Node) {
            node.appendChild(child);
        }
    }
    return node;
}

// State for Laboratorio de Áridos (ejemplo orientativo + inicio en blanco)
const EXAMPLE_ARIDOS_LAB_DATA = {
    arena: {
        mRec: 3200, mLleno: 19700, vRec: 10.0,
        mSeco: 1000, vAguaIni: 500, vAguaFin: 880,
        vConj: 600,
        mHumedo: 1050, mSecado: 1000, mTara: 100,
        sandType: "media", vDesignSeco: 400,
        laInitial: 5000, laFinal: 3800,
        finosMuestra: 2000, finosOlla: 45, finosType: "rodado",
        eaArcilla: 100, eaArena: 78,
        structureType: "armado", chlorides: 0.02, sulfates: 0.12,
        mSss: 1010, mSecoEstufa: 1000, aggregateOriginType: "natural",
        mallasTotal: 1000, barrasPasa: 250, vGranos: 35, sumL3: 350,
        rasMineralogy: "sano", sTotal: 0.15,
        sandDurabilityLoss: 4.5, sandMortarRatio: 98.0,
        aggregateAATHType: "rodado_rio"
    },
    gravilla: {
        mRec: 3200, mLleno: 18700, vRec: 10.0,
        mSeco: 1000, vAguaIni: 500, vAguaFin: 885,
        vConj: 600,
        mHumedo: 1020, mSecado: 1000, mTara: 100,
        sandType: "media", vDesignSeco: 400,
        laInitial: 5000, laFinal: 3800,
        finosMuestra: 2000, finosOlla: 45, finosType: "rodado",
        eaArcilla: 100, eaArena: 78,
        structureType: "armado", chlorides: 0.02, sulfates: 0.12,
        mSss: 1010, mSecoEstufa: 1000, aggregateOriginType: "natural",
        mallasTotal: 1000, barrasPasa: 250, vGranos: 35, sumL3: 350,
        rasMineralogy: "sano", sTotal: 0.15,
        sandDurabilityLoss: 4.5, sandMortarRatio: 98.0,
        aggregateAATHType: "triturado_granitico"
    },
    grava: {
        mRec: 3200, mLleno: 18500, vRec: 10.0,
        mSeco: 1000, vAguaIni: 500, vAguaFin: 890,
        vConj: 600,
        mHumedo: 1015, mSecado: 1000, mTara: 100,
        sandType: "media", vDesignSeco: 400,
        laInitial: 5000, laFinal: 3800,
        finosMuestra: 2000, finosOlla: 45, finosType: "rodado",
        eaArcilla: 100, eaArena: 78,
        structureType: "armado", chlorides: 0.02, sulfates: 0.12,
        mSss: 1010, mSecoEstufa: 1000, aggregateOriginType: "natural",
        mallasTotal: 1000, barrasPasa: 250, vGranos: 35, sumL3: 350,
        rasMineralogy: "sano", sTotal: 0.15,
        sandDurabilityLoss: 4.5, sandMortarRatio: 98.0,
        aggregateAATHType: "triturado_granitico"
    },
    grava2: {
        mRec: 3200, mLleno: 18500, vRec: 10.0,
        mSeco: 1000, vAguaIni: 500, vAguaFin: 890,
        vConj: 600,
        mHumedo: 1015, mSecado: 1000, mTara: 100,
        sandType: "media", vDesignSeco: 400,
        laInitial: 5000, laFinal: 3800,
        finosMuestra: 2000, finosOlla: 45, finosType: "rodado",
        eaArcilla: 100, eaArena: 78,
        structureType: "armado", chlorides: 0.02, sulfates: 0.12,
        mSss: 1010, mSecoEstufa: 1000, aggregateOriginType: "natural",
        mallasTotal: 1000, barrasPasa: 250, vGranos: 35, sumL3: 350,
        rasMineralogy: "sano", sTotal: 0.15,
        sandDurabilityLoss: 4.5, sandMortarRatio: 98.0,
        aggregateAATHType: "triturado_granitico"
    }
};
const DEFAULT_ARIDOS_LAB_DATA = EXAMPLE_ARIDOS_LAB_DATA;

function createEmptyAridosLabData(agg) {
    return {
        mRec: null, mLleno: null, vRec: null,
        mSeco: null, vAguaIni: null, vAguaFin: null,
        vConj: null,
        mHumedo: null, mSecado: null, mTara: null,
        sandType: "auto", vDesignSeco: null,
        laInitial: null, laFinal: null,
        finosMuestra: null, finosOlla: null, finosType: "rodado",
        eaArcilla: null, eaArena: null,
        structureType: "armado", chlorides: null, sulfates: null,
        mSss: null, mSecoEstufa: null, aggregateOriginType: "natural",
        mallasTotal: null, barrasPasa: null, vGranos: null, sumL3: null,
        rasMineralogy: "", sTotal: null,
        sandDurabilityLoss: null, sandMortarRatio: null,
        aggregateAATHType: (agg === "arena") ? "rodado_rio" : "triturado_granitico",
        sieves: {}
    };
}

let aridosLabData = {
    arena: createEmptyAridosLabData("arena"),
    gravilla: createEmptyAridosLabData("gravilla"),
    grava: createEmptyAridosLabData("grava"),
    grava2: createEmptyAridosLabData("grava2")
};

let isEditingLabSieves = false;
let activeLabAggregate = "arena";
const ARIDOS_LOT_STORAGE_KEY = "hormigonmix_aridos_lote_activo";
const ARIDOS_LOTS_STORE_KEY = "hormigonmix_aridos_lotes_v1";
let editingLotCode = null;
let loadedIterationId = null;
let pendingLotUpdateContext = null;
let aridosLotsStore = {
    nextId: 1,
    lots: [],
    selectedMixLots: { arena: "", gravilla: "", grava: "", grava2: "" }
};

const LOT_AGG_NAMES = {
    arena: "Arena (Fino)",
    gravilla: "Gravilla",
    grava: "Piedra / Grava 1",
    grava2: "Piedra / Grava 2"
};

const STAT_MODEL_LABELS = {
    mean: "Media aritmética",
    median: "Mediana (P50)",
    trimmed: "Media depurada",
    conservative: "Conservador (P90)",
    latest: "Última iteración"
};

function formatLotCode(num) {
    return String(Math.max(1, parseInt(num, 10) || 1)).padStart(4, "0");
}

function getSlotColClass(slot) {
    if (slot === "gravilla") return "gravilla-sieve";
    if (slot === "grava") return "grava-sieve";
    if (slot === "grava2") return "grava2-sieve";
    return "sand-sieve";
}

function readMainSievesMapForSlot(slot) {
    const colClass = getSlotColClass(slot);
    const out = {};
    document.querySelectorAll("#tableSieves tbody tr").forEach(tr => {
        const key = String(parseFloat(tr.dataset.sieve));
        const val = parseNumInput(tr.querySelector(`.${colClass}`)?.value, 0);
        out[key] = val;
    });
    return out;
}

function writeMainSievesMapForSlot(slot, sievesMap, { isCrossNorm = false } = {}) {
    if (!sievesMap) return;
    const colClass = getSlotColClass(slot);
    document.querySelectorAll("#tableSieves tbody tr").forEach(tr => {
        const sizeNum = parseFloat(tr.dataset.sieve);
        const inp = tr.querySelector(`.${colClass}`);
        if (!inp) return;
        let matchedVal = null;
        for (const k of Object.keys(sievesMap)) {
            if (Math.abs(parseFloat(k) - sizeNum) < 0.01) {
                matchedVal = parseFloat(sievesMap[k]) || 0;
                break;
            }
        }
        if (matchedVal !== null) {
            inp.value = matchedVal;
            window.HormigonNormUI?.markMissingField?.(inp, false);
        } else if (isCrossNorm && sizeNum > 0) {
            inp.value = "";
            window.HormigonNormUI?.markMissingField?.(inp, true);
        } else {
            inp.value = 0;
            window.HormigonNormUI?.markMissingField?.(inp, false);
        }
    });
}

function parseOptionalNum(val) {
    if (val === null || val === undefined) return null;
    const cleaned = String(val).trim().replace(",", ".");
    if (cleaned === "") return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
}

function captureDefaultSievesFromMainTable() {
    ["arena", "gravilla", "grava", "grava2"].forEach(agg => {
        const snap = readMainSievesMapForSlot(agg);
        if (!EXAMPLE_ARIDOS_LAB_DATA[agg].sieves) {
            EXAMPLE_ARIDOS_LAB_DATA[agg].sieves = { ...snap };
        }
    });
}

function findAggregateLotByCode(code) {
    if (!code) return null;
    return aridosLotsStore.lots.find(l => l.code === code) || null;
}

function getEffectiveSlotAATHType(slot) {
    const lot = findAggregateLotByCode(aridosLotsStore.selectedMixLots[slot]);
    if (lot && lot.aathType) return lot.aathType;
    const fallback = (slot === "arena") ? "rodado_rio" : "triturado_granitico";
    return (aridosLabData[slot] && aridosLabData[slot].aggregateAATHType) || fallback;
}

function getSieveStandardFamily(standard) {
    return (standard === "UNE" || standard === "ISO") ? "EURO" : "ASTM";
}

function syncSieveStandardUI(standard, shouldRenderLab = true) {
    const std = standard || "ASTM";
    const mainSel = document.getElementById("selectSieveSeries");
    const labSel = document.getElementById("selectLabSieveStandard");
    const badge = document.getElementById("lblMixSieveStandardBadge");
    const targetFam = getSieveStandardFamily(std);
    if (mainSel && mainSel.value !== std) {
        const opt = Array.from(mainSel.options).find(o => o.value === std);
        if (opt && !opt.disabled) mainSel.value = std;
    }
    if (labSel && labSel.value !== std) {
        const opt = Array.from(labSel.options).find(o => o.value === std);
        if (opt && !opt.disabled && getSieveStandardFamily(labSel.value) === targetFam) {
            labSel.value = std;
        }
    }
    if (badge && mainSel) badge.innerText = `Norma: ${getHormigonNormDisplayLabel()}`;
    if (typeof updateSieveSeriesAndSizes === "function") updateSieveSeriesAndSizes();
    if (shouldRenderLab && typeof renderLabActiveSieves === "function") renderLabActiveSieves();
}

function computeSieveTotalWeight(sievesMap) {
    if (!sievesMap || typeof sievesMap !== "object") return 0;
    let total = 0;
    Object.values(sievesMap).forEach(v => {
        const n = parseOptionalNum(v);
        if (n !== null && n > 0) total += n;
    });
    return total;
}

let aridosFormDirty = false;
let lastAridoGranulometrySnapshot = null;

function setAridosFormDirtyState(dirty) {
    aridosFormDirty = Boolean(dirty);
    if (typeof document === "undefined") return;
    document.querySelectorAll(".aridos-sync-status-hint").forEach(node => {
        if (aridosFormDirty) {
            node.textContent = "⏳ Cambios pendientes: guardá el lote para sincronizar con Dosificación";
            node.style.color = "var(--warning, #f59e0b)";
        } else {
            node.textContent = "⚡ Sincronizado con Dosificación";
            node.style.color = "var(--accent)";
        }
    });
}

function computeGranulometryFinosPassingPct(sievesMap, standard) {
    if (!sievesMap || typeof sievesMap !== "object") return null;
    const std = String(standard || "ASTM").trim().toUpperCase();
    const isEuro = (std === "UNE" || std === "ISO");
    const targetSieve = isEuro ? 0.063 : 0.075;
    const isFine = (activeLabAggregate === "arena");
    const hasFinosKey = Object.keys(sievesMap).some(k => Math.abs(parseFloat(k) - targetSieve) < 0.01);
    if (!isFine && !hasFinosKey) return null;

    const orderedSizes = isFine
        ? (isEuro ? [4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063, 0.0] : [9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075, 0.0])
        : (isEuro ? [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 0.063, 0.0] : [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.075, 0.0]);

    let totalWeight = 0;
    const weights = {};
    orderedSizes.forEach(sz => {
        let v = 0;
        for (const k of Object.keys(sievesMap)) {
            if (Math.abs(parseFloat(k) - sz) < 0.01) {
                const n = parseOptionalNum(sievesMap[k]);
                if (n !== null && n >= 0) v = n;
                break;
            }
        }
        weights[sz] = v;
        totalWeight += v;
    });
    if (totalWeight <= 0) return null;

    let cumRet = 0;
    for (const sz of orderedSizes) {
        if (sz > 0) {
            cumRet += (weights[sz] / totalWeight) * 100.0;
            if (Math.abs(sz - targetSieve) < 0.01) {
                return Math.max(0, 100.0 - cumRet);
            }
        }
    }
    return null;
}

function updateFinosGranulometryCrossCheck(finosPct, sievesMap, standard) {
    const warnEl = document.getElementById("badgeFinosGranDiffWarning");
    if (!warnEl) return;
    if (finosPct === null || finosPct === undefined || !Number.isFinite(finosPct)) {
        warnEl.style.display = "none";
        warnEl.textContent = "";
        return;
    }
    const granPassPct = computeGranulometryFinosPassingPct(sievesMap, standard);
    if (granPassPct === null || !Number.isFinite(granPassPct)) {
        warnEl.style.display = "none";
        warnEl.textContent = "";
        return;
    }
    const diff = Math.abs(finosPct - granPassPct);
    if (diff > 2.0) {
        const std = String(standard || "ASTM").trim().toUpperCase();
        const isEuro = (std === "UNE" || std === "ISO");
        const sieveLbl = isEuro ? "0.063 mm" : "N° 200 (0.075 mm)";
        warnEl.style.display = "block";
        warnEl.textContent = `⚠️ Discrepancia de ${diff.toFixed(1)}% entre Finos Módulo 4 (${finosPct.toFixed(1)}%) y pasante tamiz ${sieveLbl} en Granulometría (${granPassPct.toFixed(1)}%). Verificá lavado o tamizado.`;
    } else {
        warnEl.style.display = "none";
        warnEl.textContent = "";
    }
}

if (typeof window !== "undefined") {
    window.getAridosActiveGranulometrySnapshot = () => lastAridoGranulometrySnapshot;
    window.getAridosSavedLots = () => (aridosLotsStore && Array.isArray(aridosLotsStore.lots)) ? aridosLotsStore.lots : [];
}

function evaluateAggregateLabResults(agg, rawLab, sievesMap, standard) {
    const d = rawLab || {};
    const params = computeAridosAggregateParams(d) || {};
    const sieveWeight = computeSieveTotalWeight(sievesMap);
    const mf = (sieveWeight > 0) ? computeSieveFinenessModulus(sievesMap, standard) : null;

    const laIni = parseOptionalNum(d.laInitial);
    const laFin = parseOptionalNum(d.laFinal);
    const laCoef = (laIni !== null && laIni > 0 && laFin !== null && laFin >= 0 && laIni >= laFin)
        ? Math.max(0, ((laIni - laFin) / laIni) * 100)
        : null;

    const mallasTotal = parseOptionalNum(d.mallasTotal);
    const barrasPasa = parseOptionalNum(d.barrasPasa);
    const iLajas = (mallasTotal !== null && mallasTotal > 0 && barrasPasa !== null && barrasPasa >= 0)
        ? Math.max(0, (barrasPasa / mallasTotal) * 100)
        : null;

    const vGranos = parseOptionalNum(d.vGranos);
    const sumL3 = parseOptionalNum(d.sumL3);
    const cf = (vGranos !== null && vGranos > 0 && sumL3 !== null && sumL3 > 0)
        ? ((6.0 * vGranos) / (Math.PI * sumL3))
        : null;

    const sandDurabilityLoss = (agg === "arena") ? parseOptionalNum(d.sandDurabilityLoss) : null;
    const sandMortarRatio = (agg === "arena") ? parseOptionalNum(d.sandMortarRatio) : null;

    const finosMuestra = parseOptionalNum(d.finosMuestra);
    const finosOlla = parseOptionalNum(d.finosOlla);
    const finosPct = (finosMuestra !== null && finosMuestra > 0 && finosOlla !== null && finosOlla >= 0)
        ? ((finosOlla / finosMuestra) * 100)
        : null;

    const eaArcilla = parseOptionalNum(d.eaArcilla);
    const eaArena = parseOptionalNum(d.eaArena);
    const ea = (eaArcilla !== null && eaArcilla > 0 && eaArena !== null && eaArena >= 0)
        ? Math.min(100, (eaArena / eaArcilla) * 100)
        : null;

    const chlorides = parseOptionalNum(d.chlorides);
    const sulfates = parseOptionalNum(d.sulfates);
    const rasMineralogy = (d.rasMineralogy && String(d.rasMineralogy).trim() !== "") ? String(d.rasMineralogy).trim() : null;

    const sTotal = parseOptionalNum(d.sTotal);
    const legacySo3 = parseOptionalNum(d.so3);
    const so3Eff = (sulfates !== null && sulfates >= 0) ? sulfates : ((legacySo3 !== null && legacySo3 >= 0) ? legacySo3 : 0);
    const deltaS = (sTotal !== null && sTotal >= 0)
        ? Math.max(0, sTotal - 0.4 * so3Eff)
        : null;

    return {
        ...params,
        sieveWeight,
        mf,
        laCoef,
        iLajas,
        cf,
        sandDurabilityLoss: (sandDurabilityLoss !== null && sandDurabilityLoss >= 0) ? sandDurabilityLoss : null,
        sandMortarRatio: (sandMortarRatio !== null && sandMortarRatio > 0) ? sandMortarRatio : null,
        finosPct,
        ea,
        chlorides: (chlorides !== null && chlorides >= 0) ? chlorides : null,
        sulfates: (sulfates !== null && sulfates >= 0) ? sulfates : null,
        rasMineralogy,
        deltaS
    };
}

function evaluateLotCompleteness(agg, rawLab, sievesMap, standard) {
    const res = evaluateAggregateLabResults(agg, rawLab, sievesMap, standard);
    const missingBasics = [];
    if (res.rhoConj === null) missingBasics.push("Densidad Aparente");
    if (res.rhoRel === null) missingBasics.push("Densidad Relativa");
    if (res.humidity === null) missingBasics.push("Humedad");
    if (res.absCoef === null) missingBasics.push("Absorción");
    if (res.sieveWeight <= 0) missingBasics.push("Granulometría");

    const fisCount = [res.rhoConj, res.rhoRel, res.humidity, res.absCoef].filter(v => v !== null).length;
    const fisState = fisCount === 4 ? "ok" : (fisCount > 0 ? "partial" : "empty");
    const tamState = res.sieveWeight > 0 ? "ok" : "empty";

    const mecList = (agg === "arena")
        ? [res.sandDurabilityLoss, res.sandMortarRatio]
        : [res.laCoef, res.iLajas, res.cf];
    const mecDone = mecList.filter(v => v !== null).length;
    const mecState = mecDone === mecList.length ? "ok" : (mecDone > 0 ? "partial" : "empty");

    const qmList = (agg === "arena")
        ? [res.finosPct, res.ea, res.chlorides, res.sulfates, res.rasMineralogy, res.deltaS]
        : [res.finosPct, res.chlorides, res.sulfates, res.rasMineralogy, res.deltaS];
    const qmDone = qmList.filter(v => v !== null).length;
    const qmState = qmDone === qmList.length ? "ok" : (qmDone > 0 ? "partial" : "empty");

    const isComplete = missingBasics.length === 0;
    return {
        isComplete,
        status: isComplete ? "active" : "draft",
        missingBasics,
        blocks: { fisica: fisState, tamices: tamState, mecanica: mecState, quimica: qmState },
        results: res
    };
}

const STAT_NUMERIC_FIELDS = [
    { key: "mRec", dir: "mean" },
    { key: "mLleno", dir: "mean" },
    { key: "vRec", dir: "mean" },
    { key: "mSeco", dir: "mean" },
    { key: "vAguaIni", dir: "mean" },
    { key: "vAguaFin", dir: "mean" },
    { key: "vConj", dir: "mean" },
    { key: "mHumedo", dir: "high" },
    { key: "mSecado", dir: "mean" },
    { key: "mTara", dir: "mean" },
    { key: "vDesignSeco", dir: "mean" },
    { key: "laInitial", dir: "mean" },
    { key: "laFinal", dir: "low" },
    { key: "finosMuestra", dir: "mean" },
    { key: "finosOlla", dir: "high" },
    { key: "eaArcilla", dir: "mean" },
    { key: "eaArena", dir: "low" },
    { key: "chlorides", dir: "high" },
    { key: "sulfates", dir: "high" },
    { key: "mSss", dir: "high" },
    { key: "mSecoEstufa", dir: "mean" },
    { key: "mallasTotal", dir: "mean" },
    { key: "barrasPasa", dir: "high" },
    { key: "vGranos", dir: "low" },
    { key: "sumL3", dir: "high" },
    { key: "sTotal", label: "Química · Azufre total (%)", dir: "high" },
    { key: "sandDurabilityLoss", dir: "high" },
    { key: "sandMortarRatio", dir: "low" }
];

function computeSampleMeanStd(values) {
    if (!values || values.length === 0) return { mean: 0, std: 0 };
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    if (values.length < 2) return { mean, std: 0 };
    const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (values.length - 1);
    return { mean, std: Math.sqrt(Math.max(0, variance)) };
}

function computeStatValue(values, model = "mean", conservativeDir = "mean") {
    if (!values || values.length === 0) return null;
    if (values.length === 1 || model === "latest") {
        return values[values.length - 1];
    }
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    if (model === "median") {
        const mid = Math.floor(n / 2);
        return (n % 2 === 1) ? sorted[mid] : ((sorted[mid - 1] + sorted[mid]) / 2);
    }
    if (model === "trimmed") {
        if (n >= 4) {
            const slice = sorted.slice(1, n - 1);
            return computeSampleMeanStd(slice).mean;
        }
        const { mean, std } = computeSampleMeanStd(sorted);
        if (std <= 1e-9) return mean;
        const filtered = sorted.filter(v => Math.abs(v - mean) <= 1.35 * std);
        return filtered.length > 0 ? computeSampleMeanStd(filtered).mean : mean;
    }
    const { mean, std } = computeSampleMeanStd(values);
    if (model === "conservative") {
        if (conservativeDir === "high") return mean + 1.28 * std;
        if (conservativeDir === "low") return Math.max(0, mean - 1.28 * std);
    }
    return mean;
}

function computeDerivedValueStat(activeIters, extractor, model, conservativeDir) {
    const vals = activeIters
        .map(it => extractor(it))
        .filter(v => v !== null && Number.isFinite(v));
    return computeStatValue(vals, model, conservativeDir);
}

function consolidateLotIterations(lot) {
    if (!lot) return lot;
    if (!Array.isArray(lot.iterations) || lot.iterations.length === 0) {
        lot.iterations = [{
            id: 1,
            timestamp: lot.updatedAt || lot.createdAt || new Date().toISOString(),
            rawLab: JSON.parse(JSON.stringify(lot.rawLab || createEmptyAridosLabData(lot.aggregateType || "arena"))),
            sieves: JSON.parse(JSON.stringify(lot.sieves || {})),
            sieveStandard: lot.sieveStandard || "ASTM",
            aathType: lot.aathType || (lot.aggregateType === "arena" ? "rodado_rio" : "triturado_granitico"),
            active: true
        }];
    }
    lot.statModel = lot.statModel || "mean";
    const agg = lot.aggregateType || "arena";
    const model = lot.statModel;

    let activeIters = lot.iterations.filter(it => it.active !== false);
    if (activeIters.length === 0) {
        activeIters = [lot.iterations[lot.iterations.length - 1]];
        activeIters[0].active = true;
    }

    const latestIter = activeIters[activeIters.length - 1];
    lot.sieveStandard = latestIter.sieveStandard || lot.sieveStandard || "ASTM";
    lot.aathType = latestIter.aathType || lot.aathType || (agg === "arena" ? "rodado_rio" : "triturado_granitico");

    if (activeIters.length === 1 || model === "latest") {
        lot.rawLab = JSON.parse(JSON.stringify(latestIter.rawLab || createEmptyAridosLabData(agg)));
        lot.sieves = JSON.parse(JSON.stringify(latestIter.sieves || {}));
    } else {
        const mergedRaw = createEmptyAridosLabData(agg);
        ["sandType", "finosType", "structureType", "aggregateOriginType", "rasMineralogy", "aggregateAATHType"].forEach(strKey => {
            for (let idx = activeIters.length - 1; idx >= 0; idx--) {
                const v = activeIters[idx].rawLab && activeIters[idx].rawLab[strKey];
                if (v !== undefined && v !== null && String(v) !== "") {
                    mergedRaw[strKey] = v;
                    break;
                }
            }
        });
        STAT_NUMERIC_FIELDS.forEach(fd => {
            const vals = activeIters
                .map(it => parseOptionalNum(it.rawLab && it.rawLab[fd.key]))
                .filter(v => v !== null);
            mergedRaw[fd.key] = vals.length > 0 ? Number(computeStatValue(vals, model, fd.dir).toFixed(4)) : null;
        });

        // Consolidar granulometría normalizada a 1000 g para promediar curvas fielmente
        const sieveIters = activeIters.filter(it => computeSieveTotalWeight(it.sieves) > 0);
        const consolidatedSieves = {};
        if (sieveIters.length > 0) {
            const allSizes = new Set();
            sieveIters.forEach(it => Object.keys(it.sieves || {}).forEach(k => allSizes.add(String(parseFloat(k)))));
            const normWeights = sieveIters.map(it => {
                const tot = computeSieveTotalWeight(it.sieves);
                const map = {};
                allSizes.forEach(sz => {
                    let found = 0;
                    for (const k of Object.keys(it.sieves || {})) {
                        if (Math.abs(parseFloat(k) - parseFloat(sz)) < 0.01) {
                            found = parseOptionalNum(it.sieves[k]) || 0;
                            break;
                        }
                    }
                    map[sz] = tot > 0 ? (found / tot) * 1000.0 : 0;
                });
                return map;
            });
            let sumSyn = 0;
            allSizes.forEach(sz => {
                const vals = normWeights.map(m => m[sz]);
                const aggV = computeStatValue(vals, model, "mean") || 0;
                consolidatedSieves[sz] = aggV;
                sumSyn += aggV;
            });
            if (sumSyn > 0) {
                Object.keys(consolidatedSieves).forEach(sz => {
                    consolidatedSieves[sz] = Number(((consolidatedSieves[sz] / sumSyn) * 1000.0).toFixed(2));
                });
            }
        }
        lot.rawLab = mergedRaw;
        lot.sieves = consolidatedSieves;
    }

    const comp = evaluateLotCompleteness(agg, lot.rawLab, lot.sieves, lot.sieveStandard);
    const r = comp.results;

    // Si hay >= 2 iteraciones, calcular métricas directas sobre resultados por iteración para respetar estadística real
    let rhoConjOut = r.rhoConj;
    let rhoRelOut = r.rhoRel;
    let humidityOut = r.humidity;
    let absOut = r.absCoef;
    let mfOut = r.mf;
    let laOut = r.laCoef;
    let lajasOut = r.iLajas;
    let cfOut = r.cf;
    let finosOut = r.finosPct;
    let eaOut = r.ea;
    let chlOut = r.chlorides;
    let sulfOut = r.sulfates;
    let dSOut = r.deltaS;
    let durOut = r.sandDurabilityLoss;
    let morOut = r.sandMortarRatio;

    let maxCV = 0;
    let mfStd = 0;
    if (activeIters.length >= 2) {
        const iterResults = activeIters.map(it => evaluateAggregateLabResults(agg, it.rawLab, it.sieves, it.sieveStandard || lot.sieveStandard));
        const pickStat = (getter, dir) => {
            const vals = iterResults.map(getter).filter(v => v !== null && Number.isFinite(v));
            if (vals.length === 0) return null;
            return computeStatValue(vals, model, dir);
        };
        rhoConjOut = pickStat(x => x.rhoConj, "mean");
        rhoRelOut = pickStat(x => x.rhoRel, "mean");
        humidityOut = pickStat(x => x.humidity, "high");
        absOut = pickStat(x => x.absCoef, "high");
        mfOut = pickStat(x => x.mf, "mean");
        laOut = pickStat(x => x.laCoef, "high");
        lajasOut = pickStat(x => x.iLajas, "high");
        cfOut = pickStat(x => x.cf, "low");
        finosOut = pickStat(x => x.finosPct, "high");
        eaOut = pickStat(x => x.ea, "low");
        chlOut = pickStat(x => x.chlorides, "high");
        sulfOut = pickStat(x => x.sulfates, "high");
        dSOut = pickStat(x => x.deltaS, "high");
        durOut = pickStat(x => x.sandDurabilityLoss, "high");
        morOut = pickStat(x => x.sandMortarRatio, "low");

        const cvTargets = [
            iterResults.map(x => x.rhoConj),
            iterResults.map(x => x.rhoRel),
            iterResults.map(x => x.absCoef),
            iterResults.map(x => x.laCoef),
            iterResults.map(x => x.ea),
            iterResults.map(x => x.finosPct)
        ];
        cvTargets.forEach(arr => {
            const clean = arr.filter(v => v !== null && Number.isFinite(v));
            if (clean.length >= 2) {
                const { mean, std } = computeSampleMeanStd(clean);
                if (mean > 0.05) {
                    maxCV = Math.max(maxCV, (std / mean) * 100);
                }
            }
        });
        const mfVals = iterResults.map(x => x.mf).filter(v => v !== null && Number.isFinite(v));
        if (mfVals.length >= 2) {
            mfStd = computeSampleMeanStd(mfVals).std;
        }
    }

    const coefAporteOut = (rhoConjOut !== null && rhoRelOut !== null && rhoRelOut > 0.1) ? (rhoConjOut / rhoRelOut) : null;
    const equivMoistOut = (rhoConjOut !== null && humidityOut !== null) ? (rhoConjOut * 1000 * (humidityOut / 100)) : null;

    lot.status = comp.status;
    lot.missingBasics = comp.missingBasics;
    lot.completeness = comp.blocks;
    lot.homogeneity = {
        level: activeIters.length < 2 ? "single" : ((maxCV <= 8.0 && mfStd <= 0.15) ? "ok" : ((maxCV <= 18.0 && mfStd <= 0.30) ? "warn" : "bad")),
        activeCount: activeIters.length,
        totalCount: lot.iterations.length,
        maxCV: Number(maxCV.toFixed(1)),
        mfStd: Number(mfStd.toFixed(2))
    };

    lot.metrics = {
        densBulk: rhoConjOut !== null ? Math.round(rhoConjOut * 1000) : null,
        rhoRel: rhoRelOut !== null ? Number(rhoRelOut.toFixed(3)) : null,
        coefAporte: coefAporteOut !== null ? Number(coefAporteOut.toFixed(2)) : null,
        humidityPct: humidityOut !== null ? Number(humidityOut.toFixed(2)) : null,
        equivMoistLm3: equivMoistOut !== null ? Number(equivMoistOut.toFixed(1)) : null,
        absorptionPct: absOut !== null ? Number(absOut.toFixed(2)) : null,
        mf: mfOut !== null ? Number(mfOut.toFixed(2)) : null,
        laCoef: laOut !== null ? Number(laOut.toFixed(1)) : null,
        iLajas: lajasOut !== null ? Number(lajasOut.toFixed(1)) : null,
        cf: cfOut !== null ? Number(cfOut.toFixed(3)) : null,
        finosPct: finosOut !== null ? Number(finosOut.toFixed(2)) : null,
        ea: eaOut !== null ? Number(eaOut.toFixed(1)) : null,
        chlorides: chlOut !== null ? Number(chlOut.toFixed(3)) : null,
        sulfates: sulfOut !== null ? Number(sulfOut.toFixed(2)) : null,
        rasMineralogy: r.rasMineralogy,
        deltaS: dSOut !== null ? Number(dSOut.toFixed(2)) : null,
        sandDurabilityLoss: durOut !== null ? Number(durOut.toFixed(1)) : null,
        sandMortarRatio: morOut !== null ? Number(morOut.toFixed(1)) : null
    };
    return lot;
}

function saveAridosLotsStore() {
    try {
        localStorage.setItem(ARIDOS_LOTS_STORE_KEY, JSON.stringify(aridosLotsStore));
    } catch (e) { /* ignore quota errors */ }
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("aridos:lotes-actualizados"));
    }
}

function loadAridosLotsStore() {
    try {
        const raw = localStorage.getItem(ARIDOS_LOTS_STORE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.lots)) {
            aridosLotsStore.lots = parsed.lots.map(l => consolidateLotIterations(l));
            const maxExisting = aridosLotsStore.lots.reduce((mx, l) => Math.max(mx, parseInt(l.code, 10) || 0), 0);
            aridosLotsStore.nextId = Math.max(parseInt(parsed.nextId, 10) || 1, maxExisting + 1, 1);
        }
        if (parsed && parsed.selectedMixLots) {
            aridosLotsStore.selectedMixLots = {
                arena: parsed.selectedMixLots.arena || "",
                gravilla: parsed.selectedMixLots.gravilla || "",
                grava: parsed.selectedMixLots.grava || "",
                grava2: parsed.selectedMixLots.grava2 || ""
            };
        }
    } catch (e) { /* ignore parse errors */ }
}

function computeSieveFinenessModulus(sievesMap, standard) {
    const isEuro = (standard === "UNE" || standard === "ISO");
    const orderedSieves = isEuro
        ? [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063, 0.0]
        : [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075, 0.0];
    const fmSieveList = isEuro
        ? [63.0, 31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125]
        : [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];
    let totalWeight = 0;
    const vals = orderedSieves.map(sz => {
        let v = 0;
        for (const k of Object.keys(sievesMap || {})) {
            if (Math.abs(parseFloat(k) - sz) < 0.01) {
                const parsed = parseOptionalNum(sievesMap[k]);
                v = (parsed !== null && parsed >= 0) ? parsed : 0;
                break;
            }
        }
        totalWeight += v;
        return { size: sz, val: v };
    });
    if (totalWeight <= 0) return 0.0;
    let cumRet = 0;
    let mfSum = 0;
    vals.forEach(item => {
        if (item.size > 0) {
            cumRet += (item.val / totalWeight) * 100.0;
            if (fmSieveList.includes(item.size)) mfSum += cumRet;
        }
    });
    return mfSum / 100.0;
}

function renderLotIterationsPanel(lot) {
    const panel = document.getElementById("lotIterationsStatsPanel");
    if (!panel) return;
    if (!lot) {
        panel.style.display = "none";
        return;
    }
    const iters = lot.iterations || [];
    if (iters.length < 2) {
        panel.style.display = "none";
        return;
    }
    panel.style.display = "block";
    const titleEl = document.getElementById("lblLotIterationsTitle");
    if (titleEl) titleEl.innerText = `Iteraciones y Homogeneidad · Lote #${lot.code} (${lot.label})`;

    const selModel = document.getElementById("selectLotStatModel");
    if (selModel) selModel.value = lot.statModel || "mean";

    const h = lot.homogeneity || { level: "single", activeCount: iters.length, totalCount: iters.length, maxCV: 0, mfStd: 0 };
    const badge = document.getElementById("lblLotHomogeneityBadge");
    if (badge) {
        badge.className = "badge-container";
        if (h.level === "ok") {
            badge.classList.add("badge-success");
            badge.innerText = `Homogéneo (CV máx ${h.maxCV}% · s(MF)=${h.mfStd})`;
        } else if (h.level === "warn") {
            badge.classList.add("badge-warning");
            badge.innerText = `Variabilidad moderada (CV máx ${h.maxCV}% · s(MF)=${h.mfStd})`;
        } else if (h.level === "bad") {
            badge.classList.add("badge-danger");
            badge.innerText = `Heterogéneo: revisar acopio (CV ${h.maxCV}% · s(MF)=${h.mfStd})`;
        } else {
            badge.classList.add("badge-muted");
            badge.innerText = `${h.activeCount} réplica(s) activa(s)`;
        }
    }

    const metricsEl = document.getElementById("lotHomogeneityMetrics");
    if (metricsEl) {
        const m = lot.metrics || {};
        clearDomNode(metricsEl);
        const hTxt = (m.humidityPct !== null && m.humidityPct !== undefined) ? `${m.humidityPct.toFixed(1)}%` : "—";
        const aTxt = (m.absorptionPct !== null && m.absorptionPct !== undefined) ? `${m.absorptionPct.toFixed(1)}%` : "—";
        const mfTxt = (m.mf !== null && m.mf !== undefined) ? m.mf.toFixed(2) : "—";
        metricsEl.append(
            aridosEl("strong", { text: `${h.activeCount}/${h.totalCount}` }),
            " réplicas activas · Modelo: ",
            aridosEl("strong", { text: STAT_MODEL_LABELS[lot.statModel || "mean"] || String(lot.statModel || "mean") }),
            ` · Consolidado: δ=${m.densBulk ?? "—"} · H=${hTxt} · Abs=${aTxt} · MF=${mfTxt}`
        );
    }

    const tbody = document.getElementById("tableLotIterationsBody");
    if (!tbody) return;
    clearDomNode(tbody);
    iters.forEach((it) => {
        const r = evaluateAggregateLabResults(lot.aggregateType, it.rawLab, it.sieves, it.sieveStandard || lot.sieveStandard);
        const isLoaded = (loadedIterationId === it.id);
        const chk = aridosEl("input", {
            type: "checkbox",
            className: "chk-lot-iter-active",
            dataset: { iterId: it.id },
            checked: it.active !== false
        });
        chk.addEventListener("change", (e) => {
            const activeCount = lot.iterations.filter(x => x.active !== false).length;
            if (!e.target.checked && activeCount <= 1) {
                e.target.checked = true;
                showToast("Debe quedar al menos 1 iteración activa en el lote.", "warning");
                return;
            }
            it.active = e.target.checked;
            consolidateLotIterations(lot);
            saveAridosLotsStore();
            renderAggregateLotsTable();
            populateMixLotDropdowns();
            renderLotIterationsPanel(lot);
            if (Object.values(aridosLotsStore.selectedMixLots).includes(lot.code)) {
                applySelectedMixLotsToCalculator(true);
            }
        });
        const btnLoad = aridosEl("button", {
            type: "button",
            className: "btn btn-secondary btn-xs btn-load-iter",
            dataset: { iterId: it.id },
            style: { padding: "2px 8px", fontSize: "0.72rem", cursor: "pointer" },
            text: "Cargar",
            onClick: () => loadAggregateLotForEditing(lot.code, it.id)
        });
        const hIter = r.humidity !== null ? `${r.humidity.toFixed(1)}%` : "—";
        const aIter = r.absCoef !== null ? `${r.absCoef.toFixed(1)}%` : "—";
        const mfIter = r.mf !== null ? r.mf.toFixed(2) : "—";
        const tr = aridosEl("tr", {
            style: {
                borderBottom: "1px solid var(--border-color)",
                opacity: it.active === false ? "0.55" : ""
            }
        }, [
            aridosEl("td", { style: { padding: "6px 8px", fontWeight: "700" } }, [
                `#${it.id}`,
                isLoaded ? " " : null,
                isLoaded ? aridosEl("span", { className: "comp-pill iter", text: "En editor" }) : null
            ]),
            aridosEl("td", {
                style: { padding: "6px 8px", color: "var(--text-muted)", fontSize: "0.72rem" },
                text: formatShortLotDate(it.timestamp)
            }),
            aridosEl("td", {
                style: { padding: "6px 8px", fontSize: "0.74rem" },
                text: `δ=${r.rhoConj !== null ? Math.round(r.rhoConj * 1000) : "—"} · H=${hIter} · Abs=${aIter} · MF=${mfIter}`
            }),
            aridosEl("td", { style: { padding: "6px 8px", textAlign: "center" } }, [chk]),
            aridosEl("td", { style: { padding: "6px 8px", textAlign: "center" } }, [btnLoad])
        ]);
        tbody.appendChild(tr);
    });
}

function updateLotEditorBadgeUI() {
    const badge = document.getElementById("lblEditingLotBadge");
    const btnUpdate = document.getElementById("btnUpdateExistingAridoLot");
    const btnSaveNew = document.getElementById("btnSaveNewAridoLot");
    const openSel = document.getElementById("selectOpenExistingLot");
    const nextCode = formatLotCode(aridosLotsStore.nextId);
    if (btnSaveNew) {
        btnSaveNew.innerText = `💾 Guardar como Nuevo Lote (#${nextCode})`;
        btnSaveNew.style.display = editingLotCode ? "none" : "inline-flex";
    }
    if (editingLotCode) {
        const lot = findAggregateLotByCode(editingLotCode);
        if (badge) {
            const statusSuffix = lot && lot.status === "draft" ? " · En curso (Incompleto)" : (lot && lot.archived ? " · Archivado" : "");
            const iterSuffix = (lot && lot.iterations && lot.iterations.length > 1 && loadedIterationId) ? ` [Réplica #${loadedIterationId}]` : "";
            badge.innerText = `Editando Lote #${editingLotCode}${lot && lot.label ? " · " + lot.label : ""}${statusSuffix}${iterSuffix}`;
            badge.classList.toggle("archived", Boolean(lot && lot.archived));
            badge.classList.toggle("draft", Boolean(lot && lot.status === "draft" && !lot.archived));
        }
        if (btnUpdate) {
            btnUpdate.style.display = "inline-flex";
            btnUpdate.innerText = `💾 Guardar cambios en Lote #${editingLotCode}`;
        }
        if (openSel && Array.from(openSel.options).some(o => o.value === editingLotCode)) {
            openSel.value = editingLotCode;
        }
        renderLotIterationsPanel(lot);
    } else {
        if (badge) {
            badge.innerText = `Nuevo lote → #${nextCode}`;
            badge.classList.remove("archived", "draft");
        }
        if (btnUpdate) btnUpdate.style.display = "none";
        if (openSel) openSel.value = "";
        renderLotIterationsPanel(null);
    }
}

function captureCurrentLabLotPayload(agg) {
    saveAridosLabStateFromUI(agg);
    const standard = document.getElementById("selectLabSieveStandard")?.value
        || document.getElementById("selectSieveSeries")?.value
        || "ASTM";
    const rawCopy = JSON.parse(JSON.stringify(aridosLabData[agg] || createEmptyAridosLabData(agg)));
    const tbody = document.getElementById("tableLabActiveSievesBody");
    if (tbody && tbody.querySelectorAll("tr").length > 0 && agg === activeLabAggregate) {
        const sievesCopy = {};
        tbody.querySelectorAll("tr").forEach(tr => {
            const sz = String(parseFloat(tr.dataset.sieve));
            const rawVal = parseOptionalNum(tr.querySelector(".lab-active-sieve-input")?.value);
            if (rawVal !== null && rawVal >= 0) {
                sievesCopy[sz] = rawVal;
            }
        });
        rawCopy.sieves = sievesCopy;
    } else if (!rawCopy.sieves) {
        rawCopy.sieves = {};
    }
    const comp = evaluateLotCompleteness(agg, rawCopy, rawCopy.sieves, standard);
    return {
        aggregateType: agg,
        aathType: rawCopy.aggregateAATHType || (agg === "arena" ? "rodado_rio" : "triturado_granitico"),
        sieveStandard: standard,
        sieves: { ...rawCopy.sieves },
        rawLab: rawCopy,
        completeness: comp.blocks,
        status: comp.status,
        missingBasics: comp.missingBasics
    };
}

function saveNewAggregateLot() {
    const agg = activeLabAggregate || "arena";
    const payload = captureCurrentLabLotPayload(agg);
    const code = formatLotCode(aridosLotsStore.nextId);
    aridosLotsStore.nextId += 1;
    const labelInput = document.getElementById("inputLotLabel");
    const customLabel = labelInput ? labelInput.value.trim() : "";
    const nowIso = new Date().toISOString();

    const initEv = evaluateAggregateLabResults(agg, payload.rawLab, payload.sieves, payload.sieveStandard);
    const initMoistureHistory = initEv.humidity !== null ? [{
        timestamp: aridosLotMeta.lastMoistureUpdatedAt || nowIso,
        h_pct: Number(initEv.humidity.toFixed(2)),
        h_eq: initEv.equivMoist !== null ? Number(initEv.equivMoist.toFixed(1)) : null
    }] : [];

    const newLot = {
        code,
        label: customLabel || `${LOT_AGG_NAMES[agg] || agg}`,
        aggregateType: payload.aggregateType,
        aathType: payload.aathType,
        sieveStandard: payload.sieveStandard,
        statModel: "mean",
        iterations: [{
            id: 1,
            timestamp: nowIso,
            rawLab: JSON.parse(JSON.stringify(payload.rawLab)),
            sieves: JSON.parse(JSON.stringify(payload.sieves)),
            sieveStandard: payload.sieveStandard,
            aathType: payload.aathType,
            active: true
        }],
        moistureHistory: initMoistureHistory,
        rawLab: payload.rawLab,
        sieves: payload.sieves,
        createdAt: nowIso,
        updatedAt: nowIso,
        moistureUpdatedAt: aridosLotMeta.lastMoistureUpdatedAt || (initEv.humidity !== null ? nowIso : null),
        archived: false,
        cloud_id: null,
        project_id: null,
        disciplina: "aridos",
        sync_status: "local"
    };
    consolidateLotIterations(newLot);

    aridosLotsStore.lots.push(newLot);
    if (newLot.status === "active" && !aridosLotsStore.selectedMixLots[agg]) {
        const alreadyUsed = Object.values(aridosLotsStore.selectedMixLots).includes(code);
        if (!alreadyUsed) aridosLotsStore.selectedMixLots[agg] = code;
    }
    editingLotCode = newLot.code;
    loadedIterationId = 1;
    if (labelInput) labelInput.value = newLot.label;
    saveAridosLotsStore();
    setAridosFormDirtyState(false);
    updateLotEditorBadgeUI();
    renderDailyMoistureHistoryUI(newLot);
    renderAggregateLotsTable();
    populateMixLotDropdowns();
    applySelectedMixLotsToCalculator(true);
    if (typeof syncSingleLotToCloud === "function") {
        syncSingleLotToCloud(newLot);
    }
    if (typeof showToast === "function") {
        if (newLot.status === "draft") {
            showToast(`Lote #${code} guardado «En curso» (faltan básicos para usar en Hormigón: ${newLot.missingBasics.join(", ")}).`, "warning");
        } else {
            showToast(`Lote #${code} (${newLot.label}) guardado y habilitado para dosificar.`, "success");
        }
    }
    return newLot;
}

const LAB_DIFF_FIELDS = [
    { key: "mRec", label: "Dens. Conjunto · Masa recipiente (g)" },
    { key: "mLleno", label: "Dens. Conjunto · Masa lleno (g)" },
    { key: "vRec", label: "Dens. Conjunto · Volumen (L)" },
    { key: "mSeco", label: "Dens. Relativa · Masa seca (g)" },
    { key: "vAguaIni", label: "Dens. Relativa · Agua inicial (ml)" },
    { key: "vAguaFin", label: "Dens. Relativa · Agua final (ml)" },
    { key: "mHumedo", label: "Humedad · Masa húmeda (g)", isMoisture: true },
    { key: "mSecado", label: "Humedad · Masa seca (g)", isMoisture: true },
    { key: "mTara", label: "Humedad · Tara (g)", isMoisture: true },
    { key: "mSss", label: "Absorción · Masa SSS (g)" },
    { key: "mSecoEstufa", label: "Absorción · Masa seca estufa (g)" },
    { key: "laInitial", label: "Los Ángeles · Masa inicial (g)", coarseOnly: true },
    { key: "laFinal", label: "Los Ángeles · Masa retenida (g)", coarseOnly: true },
    { key: "mallasTotal", label: "Lajas · Masa total mallas (g)", coarseOnly: true },
    { key: "barrasPasa", label: "Lajas · Masa pasa barras (g)", coarseOnly: true },
    { key: "vGranos", label: "Forma · Vol. 20 granos (cm³)", coarseOnly: true },
    { key: "sumL3", label: "Forma · Sumatoria L³ (cm³)", coarseOnly: true },
    { key: "sandDurabilityLoss", label: "Sanidad Arena · Pérdida sulfatos (%)", fineOnly: true },
    { key: "sandMortarRatio", label: "Mortero Arena · Resistencia vs patrón (%)", fineOnly: true },
    { key: "finosMuestra", label: "Finos · Masa total seca (g)" },
    { key: "finosOlla", label: "Finos · Masa en fondo (g)" },
    { key: "eaArcilla", label: "Equiv. Arena · Lectura arcilla (mm)" },
    { key: "eaArena", label: "Equiv. Arena · Lectura arena (mm)" },
    { key: "chlorides", label: "Química · Cloruros Cl⁻ (%)" },
    { key: "sulfates", label: "Química · Sulfatos SO₃ (%)" },
    { key: "rasMineralogy", label: "Química · RAS Mineralogía", isString: true },
    { key: "sTotal", label: "Química · Azufre total (%)" }
];

function diffLabAgainstLot(newRaw, newSieves, lot, targetIter) {
    const oldRaw = (targetIter && targetIter.rawLab) ? targetIter.rawLab : (lot.rawLab || {});
    const oldSieves = (targetIter && targetIter.sieves) ? targetIter.sieves : (lot.sieves || {});
    const agg = lot.aggregateType || activeLabAggregate || "arena";
    const filledOnly = [];
    const modified = [];
    let moistureChanged = false;

    LAB_DIFF_FIELDS.forEach(fd => {
        if (fd.coarseOnly && agg === "arena") return;
        if (fd.fineOnly && agg !== "arena") return;
        if (fd.isString) {
            const ov = String(oldRaw[fd.key] || "");
            const nv = String(newRaw[fd.key] || "");
            if (!ov && nv) filledOnly.push(fd.label);
            else if (ov && ov !== nv) modified.push({ label: fd.label, oldText: ov, newText: nv || "Sin ensayar" });
        } else {
            const ov = parseOptionalNum(oldRaw[fd.key]);
            const nv = parseOptionalNum(newRaw[fd.key]);
            if (ov === null && nv !== null) {
                filledOnly.push(fd.label);
                if (fd.isMoisture) moistureChanged = true;
            } else if (ov !== null && (nv === null || Math.abs(ov - nv) > 1e-4)) {
                modified.push({ label: fd.label, oldText: String(ov), newText: nv === null ? "Vacío (borrado)" : String(nv) });
                if (fd.isMoisture) moistureChanged = true;
            }
        }
    });

    const oldSieveTotal = computeSieveTotalWeight(oldSieves);
    const newSieveTotal = computeSieveTotalWeight(newSieves);
    if (oldSieveTotal <= 0 && newSieveTotal > 0) {
        filledOnly.push("Granulometría (tamizado)");
    } else if (oldSieveTotal > 0) {
        const keys = new Set([...Object.keys(oldSieves || {}), ...Object.keys(newSieves || {})]);
        let sievesDiff = false;
        keys.forEach(k => {
            const ov = parseOptionalNum(oldSieves[k]) ?? 0;
            const nv = parseOptionalNum(newSieves[k]) ?? 0;
            if (Math.abs(ov - nv) > 0.1) sievesDiff = true;
        });
        if (sievesDiff) {
            const std = lot.sieveStandard || "ASTM";
            const oldMF = computeSieveFinenessModulus(oldSieves, std).toFixed(2);
            const newMF = newSieveTotal > 0 ? computeSieveFinenessModulus(newSieves, std).toFixed(2) : "Vacío";
            modified.push({
                label: "Granulometría (tamices)",
                oldText: `${oldSieveTotal.toFixed(0)} g (MF ${oldMF})`,
                newText: newSieveTotal > 0 ? `${newSieveTotal.toFixed(0)} g (MF ${newMF})` : "Vacío (borrado)"
            });
        }
    }

    return { filledOnly, modified, moistureChanged };
}

function applyLotUpdateMutation(lot, payload, mode, targetIterId, moistureChanged) {
    const labelInput = document.getElementById("inputLotLabel");
    const customLabel = labelInput ? labelInput.value.trim() : "";
    const nowIso = new Date().toISOString();

    lot.aggregateType = payload.aggregateType;
    lot.label = customLabel || lot.label || LOT_AGG_NAMES[payload.aggregateType] || payload.aggregateType;
    lot.aathType = payload.aathType;
    lot.sieveStandard = payload.sieveStandard;

    if (mode === "add_iteration") {
        const nextIterId = (lot.iterations || []).reduce((mx, it) => Math.max(mx, it.id || 0), 0) + 1;
        lot.iterations.push({
            id: nextIterId,
            timestamp: nowIso,
            rawLab: JSON.parse(JSON.stringify(payload.rawLab)),
            sieves: JSON.parse(JSON.stringify(payload.sieves)),
            sieveStandard: payload.sieveStandard,
            aathType: payload.aathType,
            active: true
        });
        loadedIterationId = nextIterId;
    } else {
        const idx = (lot.iterations || []).findIndex(it => it.id === targetIterId);
        const targetIdx = idx >= 0 ? idx : Math.max(0, (lot.iterations || []).length - 1);
        if (!lot.iterations[targetIdx]) {
            lot.iterations.push({ id: 1, active: true });
        }
        lot.iterations[targetIdx].timestamp = nowIso;
        lot.iterations[targetIdx].rawLab = JSON.parse(JSON.stringify(payload.rawLab));
        lot.iterations[targetIdx].sieves = JSON.parse(JSON.stringify(payload.sieves));
        lot.iterations[targetIdx].sieveStandard = payload.sieveStandard;
        lot.iterations[targetIdx].aathType = payload.aathType;
        loadedIterationId = lot.iterations[targetIdx].id;
    }

    lot.updatedAt = nowIso;
    if (moistureChanged || mode === "silent") {
        lot.moistureUpdatedAt = nowIso;
        aridosLotMeta.lastMoistureUpdatedAt = nowIso;
    }

    consolidateLotIterations(lot);
    saveAridosLotsStore();
    setAridosFormDirtyState(false);
    updateLotEditorBadgeUI();
    renderDailyMoistureHistoryUI(lot);
    renderAggregateLotsTable();
    populateMixLotDropdowns();
    if (typeof syncSingleLotToCloud === "function") {
        syncSingleLotToCloud(lot);
    }

    const isUsedInMix = Object.values(aridosLotsStore.selectedMixLots).includes(lot.code);
    if (isUsedInMix) {
        applySelectedMixLotsToCalculator(true);
    } else {
        updateActiveLotStatusBar();
    }
    return lot;
}

function openLotUpdateConfirmModal(lot, payload, diff, targetIterId) {
    const modal = document.getElementById("modalLotUpdateConfirm");
    if (!modal) return;
    pendingLotUpdateContext = { lot, payload, diff, targetIterId };

    const titleEl = document.getElementById("lotUpdateModalTitle");
    if (titleEl) titleEl.textContent = `Cambios detectados en Lote #${lot.code} (${lot.label})`;

    const btnAddIter = document.getElementById("btnLotConfirmAddIter");
    const nextReplicaNum = (lot.iterations || []).length + 1;
    if (btnAddIter) btnAddIter.textContent = `📊 Sumar como Nueva Iteración (Réplica #${nextReplicaNum})`;

    const diffList = document.getElementById("lotUpdateDiffList");
    if (diffList) {
        clearDomNode(diffList);
        const tbody = aridosEl("tbody", {}, diff.modified.map(m =>
            aridosEl("tr", {}, [
                aridosEl("td", {}, [aridosEl("strong", { text: m.label })]),
                aridosEl("td", { style: { color: "var(--text-muted)" }, text: m.oldText }),
                aridosEl("td", { style: { color: "var(--accent)", fontWeight: "600" }, text: m.newText })
            ])
        ));
        const table = aridosEl("table", {}, [
            aridosEl("thead", {}, [
                aridosEl("tr", {}, [
                    aridosEl("th", { text: "Ensayo modificado" }),
                    aridosEl("th", { text: "Anterior" }),
                    aridosEl("th", { text: "Nuevo" })
                ])
            ]),
            tbody
        ]);
        diffList.appendChild(table);
        if (diff.filledOnly.length > 0) {
            diffList.appendChild(aridosEl("div", {
                style: { marginTop: "6px", fontSize: "0.72rem", color: "var(--text-muted)" },
                text: `Además completaste ${diff.filledOnly.length} campo(s) que estaban sin ensayar.`
            }));
        }
    }
    modal.classList.add("open");
}

function closeLotUpdateConfirmModal() {
    const modal = document.getElementById("modalLotUpdateConfirm");
    if (modal) modal.classList.remove("open");
    pendingLotUpdateContext = null;
}

function updateExistingAggregateLot(silent = false) {
    if (!editingLotCode) return null;
    const lot = findAggregateLotByCode(editingLotCode);
    if (!lot) return null;
    const agg = activeLabAggregate || lot.aggregateType;
    const payload = captureCurrentLabLotPayload(agg);
    const targetIter = (lot.iterations || []).find(it => it.id === loadedIterationId)
        || (lot.iterations || [])[(lot.iterations || []).length - 1];
    const targetIterId = targetIter ? targetIter.id : 1;

    if (silent) {
        applyLotUpdateMutation(lot, payload, "silent", targetIterId, true);
        return lot;
    }

    const diff = diffLabAgainstLot(payload.rawLab, payload.sieves, lot, targetIter);
    if (diff.modified.length > 0) {
        openLotUpdateConfirmModal(lot, payload, diff, targetIterId);
        return null;
    }

    applyLotUpdateMutation(lot, payload, "replace", targetIterId, diff.moistureChanged);
    if (typeof showToast === "function") {
        const msg = diff.filledOnly.length > 0
            ? `Lote #${lot.code} actualizado: se completó ${diff.filledOnly.slice(0, 3).join(", ")}${diff.filledOnly.length > 3 ? "..." : ""}.`
            : `Lote #${lot.code} guardado sin cambios pendientes.`;
        showToast(msg, "success");
    }
    return lot;
}

function loadAggregateLotForEditing(code, targetIterationId = null) {
    const lot = findAggregateLotByCode(code);
    if (!lot) return;
    consolidateLotIterations(lot);
    const agg = lot.aggregateType || "arena";
    activeLabAggregate = agg;
    const selectAgg = document.getElementById("selectLabActiveAggregate");
    if (selectAgg) selectAgg.value = agg;

    let sourceRaw = lot.rawLab || {};
    let sourceSieves = lot.sieves || {};
    let sourceStd = lot.sieveStandard || "ASTM";
    const latestIter = (lot.iterations && lot.iterations.length > 0) ? lot.iterations[lot.iterations.length - 1] : null;
    if (targetIterationId !== null && lot.iterations) {
        const foundIter = lot.iterations.find(it => it.id === targetIterationId);
        if (foundIter) {
            sourceRaw = foundIter.rawLab || {};
            sourceSieves = foundIter.sieves || {};
            sourceStd = foundIter.sieveStandard || sourceStd;
            loadedIterationId = foundIter.id;
        }
    } else {
        loadedIterationId = latestIter ? latestIter.id : 1;
        if (lot.iterations && lot.iterations.length === 1 && latestIter) {
            sourceRaw = latestIter.rawLab || lot.rawLab || {};
            sourceSieves = latestIter.sieves || lot.sieves || {};
        }
    }

    aridosLabData[agg] = {
        ...createEmptyAridosLabData(agg),
        ...JSON.parse(JSON.stringify(sourceRaw)),
        sieves: JSON.parse(JSON.stringify(sourceSieves || {}))
    };
    editingLotCode = lot.code;

    const labelInput = document.getElementById("inputLotLabel");
    if (labelInput) labelInput.value = lot.label || "";
    const labStd = document.getElementById("selectLabSieveStandard");
    if (labStd && !labStd.disabled) labStd.value = sourceStd;

    loadAridosLabStateToUI(agg);
    renderLabActiveSieves();
    calculateAridosLab();
    setAridosFormDirtyState(false);
    updateLotEditorBadgeUI();
    renderDailyMoistureHistoryUI(lot);
    if (typeof showToast === "function") {
        const iterTxt = (lot.iterations && lot.iterations.length > 1) ? ` (Réplica #${loadedIterationId})` : "";
        showToast(`Lote #${lot.code}${iterTxt} cargado en el editor.`, "info");
    }
}

function startNewBlankLot() {
    editingLotCode = null;
    loadedIterationId = null;
    const agg = activeLabAggregate || "arena";
    aridosLabData[agg] = createEmptyAridosLabData(agg);
    const labelInput = document.getElementById("inputLotLabel");
    if (labelInput) labelInput.value = "";
    loadAridosLabStateToUI(agg);
    renderLabActiveSieves();
    calculateAridosLab();
    setAridosFormDirtyState(false);
    updateLotEditorBadgeUI();
    renderDailyMoistureHistoryUI(null);
    saveAridosLotToLocalStorage();
    if (typeof showToast === "function") {
        showToast("Formulario listo en blanco para ensayar un lote nuevo.", "info");
    }
}

function loadExampleIntoActiveLab() {
    const agg = activeLabAggregate || "arena";
    aridosLabData[agg] = JSON.parse(JSON.stringify(EXAMPLE_ARIDOS_LAB_DATA[agg]));
    const rawExampleSieves = { ...(aridosLabData[agg].sieves || EXAMPLE_ARIDOS_LAB_DATA[agg].sieves || {}) };
    const activeStd = document.getElementById("selectLabSieveStandard")?.value || "ASTM";
    const activeFam = window.HormigonNormEngine?.getSieveFamily?.(activeStd) || "ASTM";
    const allowedSeries = window.HormigonNormEngine?.ARIDOS_SIEVES?.[activeFam]?.[agg === "arena" ? "fine" : "coarse"];
    if (Array.isArray(allowedSeries) && allowedSeries.length > 0) {
        const filtered = {};
        for (const [k, v] of Object.entries(rawExampleSieves)) {
            const numK = Number(k);
            if (allowedSeries.some(sz => Math.abs(sz - numK) < 0.01)) {
                filtered[k] = v;
            }
        }
        aridosLabData[agg].sieves = filtered;
    } else {
        aridosLabData[agg].sieves = rawExampleSieves;
    }
    if (window.__aridosMissingSieves instanceof Set) {
        window.__aridosMissingSieves.clear();
    }
    loadAridosLabStateToUI(agg);
    renderLabActiveSieves();
    calculateAridosLab();
    setAridosFormDirtyState(true);
    saveAridosLotToLocalStorage();
    if (typeof showToast === "function") {
        showToast("Valores de ejemplo cargados para pruebas.", "info");
    }
}

function clearLotEditorDraft() {
    startNewBlankLot();
}

function toggleArchiveAggregateLot(code) {
    const lot = findAggregateLotByCode(code);
    if (!lot) return;
    lot.archived = !lot.archived;
    lot.updatedAt = new Date().toISOString();
    saveAridosLotsStore();
    updateLotEditorBadgeUI();
    renderAggregateLotsTable();
    populateMixLotDropdowns();
    updateActiveLotStatusBar();
    updateProdActiveLotsBadge();
    if (typeof syncSingleLotToCloud === "function") {
        syncSingleLotToCloud(lot);
    }
    if (typeof showToast === "function") {
        showToast(lot.archived ? `Lote #${lot.code} archivado (conservado en trazabilidad).` : `Lote #${lot.code} restaurado a activos.`, "info");
    }
}

function buildAggregateLotsExportPayload() {
    return {
        app: "HormigonIA-V2",
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        nextId: aridosLotsStore.nextId,
        selectedMixLots: { ...aridosLotsStore.selectedMixLots },
        lots: aridosLotsStore.lots
    };
}

function exportAggregateLotsJSON() {
    const payload = buildAggregateLotsExportPayload();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `hormigonia_lotes_aridos_${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof showToast === "function") {
        showToast(`Respaldo de ${payload.lots.length} lote(s) descargado (.json).`, "success");
    }
    return payload;
}

function renderAridosImportStatus(errors = [], warnings = [], successMsg = "") {
    const box = document.getElementById("aridosImportStatusBox");
    if (!box) return;
    clearDomNode(box);
    if (errors.length > 0) {
        box.appendChild(aridosEl("div", { className: "suelos-status-card suelos-status-error" }, [
            aridosEl("strong", { text: "❌ Error al importar respaldo" }),
            aridosEl("ul", { className: "suelos-status-list" }, errors.map(e => aridosEl("li", { text: String(e) })))
        ]));
        return;
    }
    if (warnings.length > 0) {
        box.appendChild(aridosEl("div", { className: "suelos-status-card suelos-status-warning" }, [
            aridosEl("strong", { text: "⚠️ Advertencia en importación" }),
            aridosEl("ul", { className: "suelos-status-list" }, warnings.map(w => aridosEl("li", { text: String(w) })))
        ]));
    }
    if (successMsg) {
        box.appendChild(aridosEl("div", { className: "suelos-status-card suelos-status-ok", text: `✔️ ${successMsg}` }));
    }
}

function importAggregateLotsJSON(file) {
    if (!file) return;
    const storeApi = window.AridosHistoryStore;
    if (storeApi && typeof storeApi.validateAridosBackupFile === "function") {
        const check = storeApi.validateAridosBackupFile(file);
        if (!check.ok) {
            renderAridosImportStatus([check.error]);
            if (typeof showToast === "function") showToast(check.error, "error");
            return;
        }
    } else {
        const fname = String(file.name || "").toLowerCase();
        if (!fname.endsWith(".json") || file.size <= 0 || file.size > 5 * 1024 * 1024) {
            const errMsg = "Archivo inválido: solo se permiten respaldos .json de hasta 5 MB.";
            renderAridosImportStatus([errMsg]);
            if (typeof showToast === "function") showToast(errMsg, "error");
            return;
        }
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const rawText = String(e.target.result || "");
            let res;
            if (storeApi && typeof storeApi.importAridosBackupJson === "function") {
                res = storeApi.importAridosBackupJson(rawText, aridosLotsStore.lots);
            } else {
                const dangerous = new Set(["__proto__", "constructor", "prototype"]);
                const parsed = JSON.parse(rawText, (k, v) => (dangerous.has(k) ? undefined : v));
                if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.lots)) {
                    throw new Error("Estructura de respaldo inválida (schemaVersion === 1 requerido).");
                }
                const existingCodes = new Set(aridosLotsStore.lots.map(l => String(l.code)));
                const newLots = [];
                let skipped = 0;
                let rejected = 0;
                parsed.lots.forEach(inLot => {
                    if (!inLot || typeof inLot.code !== "string" || !inLot.rawLab) {
                        rejected += 1;
                        return;
                    }
                    if (existingCodes.has(inLot.code)) {
                        skipped += 1;
                        return;
                    }
                    existingCodes.add(inLot.code);
                    newLots.push(inLot);
                });
                res = { ok: newLots.length > 0 || (skipped > 0 && rejected === 0), imported: newLots.length, skippedDuplicates: skipped, rejectedInvalid: rejected, newLots, nextId: aridosLotsStore.nextId, errors: [] };
            }

            if (!res.ok && res.imported === 0 && res.skippedDuplicates === 0) {
                renderAridosImportStatus(res.errors);
                if (typeof showToast === "function") showToast(res.errors[0] || "Respaldo inválido.", "error");
                return;
            }

            res.newLots.forEach(inLot => {
                aridosLotsStore.lots.push(consolidateLotIterations(inLot));
            });
            aridosLotsStore.lots.sort((a, b) => (parseInt(a.code, 10) || 0) - (parseInt(b.code, 10) || 0));
            const maxCode = aridosLotsStore.lots.reduce((mx, l) => Math.max(mx, parseInt(l.code, 10) || 0), 0);
            aridosLotsStore.nextId = Math.max(aridosLotsStore.nextId, res.nextId || 1, maxCode + 1);
            saveAridosLotsStore();
            updateLotEditorBadgeUI();
            renderAggregateLotsTable();
            populateMixLotDropdowns();
            if (typeof renderAridosCloudSyncBar === "function") renderAridosCloudSyncBar();

            const summary = `Importados: ${res.imported}, duplicados omitidos: ${res.skippedDuplicates}` +
                (res.rejectedInvalid > 0 ? `, inválidos descartados: ${res.rejectedInvalid}` : "");
            renderAridosImportStatus(
                [],
                res.rejectedInvalid > 0 ? [`Se descartaron ${res.rejectedInvalid} lote(s) inválidos.`] : [],
                `Respaldo procesado sin sobreescribir lotes existentes (${summary}).`
            );
            if (typeof showToast === "function") showToast(summary, "success");
        } catch (err) {
            renderAridosImportStatus([`No se pudo importar el respaldo: ${err.message}`]);
            if (typeof showToast === "function") showToast(`No se pudo importar el respaldo: ${err.message}`, "error");
        }
    };
    reader.readAsText(file);
}

function formatShortLotDate(iso) {
    if (!iso) return "Sin registro";
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return "Sin registro";
    const today = new Date().toDateString() === dt.toDateString();
    const hhmm = dt.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
    return today ? `Hoy ${hhmm}` : `${dt.toLocaleDateString("es-AR")} ${hhmm}`;
}

let lastKnownAridosAuth = { loggedIn: false, email: null, userId: null };

function renderDailyMoistureHistoryUI(lot) {
    const container = document.getElementById("aridosMoistureHistoryList");
    if (!container) return;
    clearDomNode(container);
    const list = (lot && Array.isArray(lot.moistureHistory)) ? lot.moistureHistory : [];
    if (list.length === 0) {
        container.textContent = "Historial diario del lote: sin mediciones acumuladas aún.";
        return;
    }
    const recent = list.slice(-5).reverse();
    container.appendChild(aridosEl("div", {
        style: { fontWeight: "700", marginBottom: "3px", color: "var(--text)" },
        text: `Historial de humedad (${list.length} registro${list.length === 1 ? "" : "s"}):`
    }));
    const ul = aridosEl("ul", { style: { margin: "0", paddingLeft: "16px", lineHeight: "1.35" } }, recent.map(item =>
        aridosEl("li", {
            text: `${formatShortLotDate(item.timestamp)} → H=${Number(item.h_pct).toFixed(2)}%${item.h_eq !== null && item.h_eq !== undefined ? ` (Heq=${Number(item.h_eq).toFixed(1)} kg/m³)` : ""}`
        })
    ));
    container.appendChild(ul);
}

function renderAridosCloudSyncBar(authState = lastKnownAridosAuth, cloudError = null) {
    const bar = document.getElementById("aridosCloudSyncBar");
    if (!bar) return;
    clearDomNode(bar);

    const pendingCount = (aridosLotsStore.lots || []).filter(l => l && !l.cloud_id).length;
    if (!authState || !authState.loggedIn) {
        bar.appendChild(aridosEl("span", {
            className: "suelos-sync-note",
            text: "💾 Modo local: los lotes se guardan en este navegador. Iniciá sesión para sincronizarlos con tu cuenta."
        }));
        return;
    }

    const msg = cloudError
        ? `⚠️ Sin conexión con Supabase (${cloudError}); trabajando en modo local.`
        : `☁️ Cuenta conectada (${authState.email || "Sesión activa"}) · Persistencia activa en Supabase (disciplina: aridos)`;
    bar.appendChild(aridosEl("span", { className: "suelos-sync-note", text: msg }));

    if (pendingCount > 0 && window.AridosHistoryStore && typeof window.AridosHistoryStore.syncLocalLotsToCloudAsync === "function") {
        const btnSync = aridosEl("button", {
            type: "button",
            id: "btnSyncLocalAridosToCloud",
            className: "btn btn-primary btn-xs",
            text: `☁️ Sincronizar lotes locales con mi cuenta (${pendingCount})`,
            onClick: async () => {
                btnSync.disabled = true;
                btnSync.textContent = "⏳ Sincronizando...";
                const res = await window.AridosHistoryStore.syncLocalLotsToCloudAsync(aridosLotsStore.lots);
                aridosLotsStore.lots = (res.updatedLots || aridosLotsStore.lots).map(l => consolidateLotIterations(l));
                saveAridosLotsStore();
                renderAggregateLotsTable();
                renderAridosCloudSyncBar(lastKnownAridosAuth, null);
                if (res.ok) {
                    renderAridosImportStatus([], [], `Sincronización completada: ${res.synced} subido(s), ${res.skipped} ya existente(s) omitido(s).`);
                } else {
                    renderAridosImportStatus(res.errors || ["No se pudieron sincronizar todos los lotes."]);
                }
            }
        });
        bar.appendChild(btnSync);
    }
}

async function syncSingleLotToCloud(lot) {
    const storeApi = window.AridosHistoryStore;
    if (!lot || !storeApi || typeof storeApi.saveLotToCloudAsync !== "function") return;
    const authCtx = await storeApi.getSupabaseAuthContext();
    if (!authCtx || !authCtx.user) {
        lastKnownAridosAuth = { loggedIn: false, email: null, userId: null };
        renderAridosCloudSyncBar(lastKnownAridosAuth, null);
        return;
    }
    lastKnownAridosAuth = { loggedIn: true, email: authCtx.user.email || null, userId: authCtx.user.id };
    const res = await storeApi.saveLotToCloudAsync(lot, { proyecto: lot.proyecto || "" });
    if (res && res.lot) {
        Object.assign(lot, res.lot);
        saveAridosLotsStore();
        renderAggregateLotsTable();
    }
    renderAridosCloudSyncBar(lastKnownAridosAuth, res.ok ? null : (res.error || null));
    if (!res.ok && res.notice && typeof showToast === "function") {
        showToast(res.notice, "warning");
    }
}

async function refreshAridosCloudBridge() {
    const storeApi = window.AridosHistoryStore;
    if (!storeApi || typeof storeApi.fetchCloudAridosLotsAsync !== "function") {
        renderAridosCloudSyncBar({ loggedIn: false, email: null, userId: null }, null);
        return;
    }
    const { auth, cloudLots, cloudError } = await storeApi.fetchCloudAridosLotsAsync();
    lastKnownAridosAuth = auth || { loggedIn: false, email: null, userId: null };
    if (lastKnownAridosAuth.loggedIn && Array.isArray(cloudLots) && cloudLots.length > 0) {
        const localByCode = new Map(aridosLotsStore.lots.map(l => [l.code, l]));
        let changed = false;
        cloudLots.forEach(cLot => {
            const norm = consolidateLotIterations(cLot);
            const existing = localByCode.get(norm.code);
            if (!existing) {
                aridosLotsStore.lots.push(norm);
                changed = true;
            } else if (!existing.cloud_id || new Date(norm.updatedAt || 0) > new Date(existing.updatedAt || 0)) {
                Object.assign(existing, norm);
                changed = true;
            }
        });
        if (changed) {
            aridosLotsStore.lots.sort((a, b) => (parseInt(a.code, 10) || 0) - (parseInt(b.code, 10) || 0));
            const maxCode = aridosLotsStore.lots.reduce((mx, l) => Math.max(mx, parseInt(l.code, 10) || 0), 0);
            aridosLotsStore.nextId = Math.max(aridosLotsStore.nextId, maxCode + 1);
            saveAridosLotsStore();
            renderAggregateLotsTable();
            populateMixLotDropdowns();
            updateLotEditorBadgeUI();
        }
    }
    renderAridosCloudSyncBar(lastKnownAridosAuth, cloudError);
}

function renderAggregateLotsTable() {
    const tbody = document.getElementById("aridosLotsTableBody");
    const emptyEl = document.getElementById("noAridosLotsMessage");
    const showArchived = Boolean(document.getElementById("chkShowArchivedLots")?.checked);
    const openSel = document.getElementById("selectOpenExistingLot");
    if (openSel) {
        clearDomNode(openSel);
        openSel.appendChild(aridosEl("option", { value: "", text: "📂 Abrir lote guardado..." }));
        aridosLotsStore.lots.filter(l => !l.archived).forEach(l => {
            const st = l.status === "draft" ? " [En curso]" : "";
            openSel.appendChild(aridosEl("option", {
                value: l.code,
                text: `#${l.code} · ${l.label} (${LOT_AGG_NAMES[l.aggregateType] || l.aggregateType})${st}`
            }));
        });
        if (editingLotCode && Array.from(openSel.options).some(o => o.value === editingLotCode)) {
            openSel.value = editingLotCode;
        }
    }
    if (!tbody) return;
    clearDomNode(tbody);

    const visibleLots = aridosLotsStore.lots.filter(l => showArchived || !l.archived);
    if (emptyEl) {
        if (aridosLotsStore.lots.length === 0) {
            emptyEl.textContent = 'Todavía no hay lotes guardados. Cargá los ensayos de un árido arriba y tocá "Guardar como Nuevo Lote (#0001)".';
            emptyEl.style.display = "block";
        } else if (visibleLots.length === 0) {
            emptyEl.textContent = 'Todos los lotes están archivados. Marcá "Mostrar archivados" para verlos o restaurarlos.';
            emptyEl.style.display = "block";
        } else {
            emptyEl.style.display = "none";
        }
    }

    const makeCompPill = (lbl, st) => aridosEl("span", {
        className: `comp-pill ${st}`,
        text: `${lbl} ${st === "ok" ? "✓" : (st === "partial" ? "…" : "—")}`
    });

    visibleLots.forEach(lot => {
        consolidateLotIterations(lot);
        const m = lot.metrics || {};
        const b = lot.completeness || { fisica: "empty", tamices: "empty", mecanica: "empty", quimica: "empty" };
        const nIter = (lot.iterations || []).length;
        const isDraft = lot.status === "draft";
        const badgeCls = lot.archived ? "archived" : (isDraft ? "draft" : "");
        const statusColor = lot.archived ? "var(--text-muted)" : (isDraft ? "#d97706" : "var(--accent)");
        const statusText = lot.archived ? "Archivado" : (isDraft ? "En curso" : "Activo");

        const dTxt = m.densBulk !== null && m.densBulk !== undefined ? `${m.densBulk}` : "—";
        const hTxt = m.humidityPct !== null && m.humidityPct !== undefined ? `${m.humidityPct.toFixed(1)}%` : "—";
        const aTxt = m.absorptionPct !== null && m.absorptionPct !== undefined ? `${m.absorptionPct.toFixed(1)}%` : "—";
        const mfTxt = m.mf !== null && m.mf !== undefined ? `${m.mf.toFixed(2)}` : "—";

        const originBadge = lot.cloud_id
            ? aridosEl("span", { className: "suelos-origin-badge cloud", text: "☁️", title: "Sincronizado en Supabase" })
            : (lot.sync_status === "pending_sync"
                ? aridosEl("span", { className: "suelos-origin-badge pending", text: "⏳", title: "Pendiente de sincronizar" })
                : null);

        const tr = aridosEl("tr", {
            style: {
                borderBottom: "1px solid var(--border-color)",
                opacity: lot.archived ? "0.7" : ""
            }
        }, [
            aridosEl("td", { style: { padding: "8px", whiteSpace: "nowrap" } }, [
                aridosEl("span", { className: `lot-code-badge ${badgeCls}`, text: `#${lot.code}` }),
                originBadge
            ]),
            aridosEl("td", { style: { padding: "8px" } }, [
                aridosEl("strong", { text: lot.label || LOT_AGG_NAMES[lot.aggregateType] || lot.aggregateType }),
                aridosEl("br"),
                aridosEl("span", {
                    style: { fontSize: "0.7rem", color: "var(--text-muted)" },
                    text: LOT_AGG_NAMES[lot.aggregateType] || lot.aggregateType
                })
            ]),
            aridosEl("td", {
                style: { padding: "8px", fontSize: "0.74rem" },
                text: `δ=${dTxt} kg/m³ · H=${hTxt} · Abs=${aTxt} · MF=${mfTxt}`
            }),
            aridosEl("td", { style: { padding: "8px" } }, [
                aridosEl("div", { className: "comp-pills-wrap" }, [
                    makeCompPill("Fís", b.fisica),
                    makeCompPill("Tam", b.tamices),
                    makeCompPill("Mec", b.mecanica),
                    makeCompPill("Quím", b.quimica),
                    nIter > 1 ? aridosEl("span", { className: "comp-pill iter", text: `${nIter} iter.` }) : null
                ])
            ]),
            aridosEl("td", {
                style: { padding: "8px", textAlign: "center", fontWeight: "600" },
                text: lot.sieveStandard || "ASTM"
            }),
            aridosEl("td", {
                style: { padding: "8px", fontSize: "0.74rem", color: "var(--text-muted)" },
                text: formatShortLotDate(lot.moistureUpdatedAt || lot.updatedAt)
            }),
            aridosEl("td", { style: { padding: "8px", textAlign: "center" } }, [
                aridosEl("span", {
                    style: { fontSize: "0.72rem", fontWeight: "700", color: statusColor },
                    text: statusText
                })
            ]),
            aridosEl("td", { style: { padding: "8px", textAlign: "center", whiteSpace: "nowrap" } }, [
                aridosEl("button", {
                    type: "button",
                    className: "btn btn-secondary btn-xs btn-lot-load",
                    dataset: { code: lot.code },
                    style: { padding: "3px 8px", fontSize: "0.72rem", cursor: "pointer", marginRight: "4px" },
                    text: "📂 Cargar / Editar",
                    onClick: () => loadAggregateLotForEditing(lot.code)
                }),
                aridosEl("button", {
                    type: "button",
                    className: "btn btn-secondary btn-xs btn-lot-archive",
                    dataset: { code: lot.code },
                    style: { padding: "3px 8px", fontSize: "0.72rem", cursor: "pointer" },
                    text: lot.archived ? "♻️ Desarchivar" : "📦 Archivar",
                    onClick: () => toggleArchiveAggregateLot(lot.code)
                })
            ])
        ]);
        tbody.appendChild(tr);
    });
}

function populateMixLotDropdowns() {
    const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const activeSlots = numAgg === 2 ? ["arena", "gravilla"]
        : (numAgg === 4 ? ["arena", "gravilla", "grava", "grava2"] : ["arena", "gravilla", "grava"]);
    const slotSelectIds = {
        arena: "selectMixLotArena",
        gravilla: "selectMixLotGravilla",
        grava: "selectMixLotGrava",
        grava2: "selectMixLotGrava2"
    };

    // Bloquear asignaciones previas a lotes incompletos ("draft") o duplicados entre columnas activas
    const seenCodes = new Set();
    let storeDirty = false;
    activeSlots.forEach(s => {
        const c = aridosLotsStore.selectedMixLots[s];
        if (!c) return;
        const lotObj = findAggregateLotByCode(c);
        if (!lotObj || lotObj.status === "draft" || seenCodes.has(c)) {
            aridosLotsStore.selectedMixLots[s] = "";
            storeDirty = true;
        } else {
            seenCodes.add(c);
        }
    });
    if (storeDirty) saveAridosLotsStore();

    Object.entries(slotSelectIds).forEach(([slot, elId]) => {
        const sel = document.getElementById(elId);
        if (!sel) return;
        const currentCode = aridosLotsStore.selectedMixLots[slot] || "";
        const usedInOtherSlots = new Set(
            activeSlots
                .filter(s => s !== slot && aridosLotsStore.selectedMixLots[s])
                .map(s => aridosLotsStore.selectedMixLots[s])
        );
        clearDomNode(sel);

        const baseOpt = document.createElement("option");
        baseOpt.value = "";
        baseOpt.textContent = "Valores base estándar";
        sel.appendChild(baseOpt);

        const isMatch = (lot) => {
            if (slot === "gravilla" && numAgg === 2) {
                return lot.aggregateType === "grava" || lot.aggregateType === "gravilla" || lot.aggregateType === "grava2";
            }
            return lot.aggregateType === slot;
        };

        const readyLots = aridosLotsStore.lots.filter(l => !l.archived && l.status !== "draft");
        const draftLots = aridosLotsStore.lots.filter(l => !l.archived && l.status === "draft");
        const recommended = readyLots.filter(isMatch);
        const others = readyLots.filter(l => !isMatch(l));

        const buildOption = (lot, extraTag = "", forceDisabled = false) => {
            const m = lot.metrics || {};
            const opt = document.createElement("option");
            opt.value = lot.code;
            const hTxt = (m.humidityPct !== null && m.humidityPct !== undefined) ? `${m.humidityPct.toFixed(1)}%` : "—";
            const dTxt = (m.densBulk !== null && m.densBulk !== undefined) ? `${m.densBulk}` : "—";
            const dupTag = (!forceDisabled && usedInOtherSlots.has(lot.code)) ? " [Ya seleccionado en otro árido]" : "";
            opt.textContent = `#${lot.code} — ${lot.label} (H:${hTxt} · δ:${dTxt})${extraTag}${dupTag}`;
            if (forceDisabled || usedInOtherSlots.has(lot.code)) {
                opt.disabled = true;
            }
            return opt;
        };

        if (recommended.length > 0) {
            const og = document.createElement("optgroup");
            og.label = "Lotes disponibles";
            recommended.forEach(l => og.appendChild(buildOption(l)));
            sel.appendChild(og);
        }
        if (others.length > 0) {
            const og2 = document.createElement("optgroup");
            og2.label = "Otros lotes activos";
            others.forEach(l => og2.appendChild(buildOption(l)));
            sel.appendChild(og2);
        }
        if (draftLots.length > 0) {
            const ogDraft = document.createElement("optgroup");
            ogDraft.label = "En curso (incompletos — bloqueados)";
            draftLots.forEach(l => {
                const miss = (l.missingBasics && l.missingBasics.length > 0) ? ` [Falta: ${l.missingBasics.slice(0, 2).join(", ")}]` : " [Incompleto]";
                ogDraft.appendChild(buildOption(l, miss, true));
            });
            sel.appendChild(ogDraft);
        }

        if (currentCode) {
            const selectedLot = findAggregateLotByCode(currentCode);
            if (selectedLot && selectedLot.archived) {
                const ogArch = document.createElement("optgroup");
                ogArch.label = "Lote archivado (en uso)";
                ogArch.appendChild(buildOption(selectedLot, " [Archivado]"));
                sel.appendChild(ogArch);
            }
            sel.value = currentCode;
        } else {
            sel.value = "";
        }
    });
}

function buildMixLotsMemorySectionNode(numAgg) {
    const activeSlots = numAgg === 2 ? ["arena", "gravilla"]
        : (numAgg === 4 ? ["arena", "gravilla", "grava", "grava2"] : ["arena", "gravilla", "grava"]);
    const assigned = [];
    activeSlots.forEach(slot => {
        const code = aridosLotsStore.selectedMixLots[slot];
        if (!code) return;
        const lot = findAggregateLotByCode(code);
        if (lot) {
            consolidateLotIterations(lot);
            assigned.push({ slot, lot });
        }
    });
    if (assigned.length === 0) {
        return aridosEl("p", {
            className: "calc-mem-text",
            style: { fontSize: "0.78rem", color: "#555", margin: "-6px 0 14px 0" }
        }, [
            aridosEl("em", { text: "Nota sobre áridos:" }),
            " Diseño calculado con propiedades base estándar (sin lotes individuales de laboratorio asignados)."
        ]);
    }

    const section = aridosEl("div", { className: "calc-mem-section" }, [
        aridosEl("h2", { className: "calc-mem-subtitle", text: "1.B. Caracterización de Lotes de Áridos Utilizados" })
    ]);
    let anyOmitted = false;

    assigned.forEach(({ slot, lot }) => {
        const slotName = (slot === "gravilla" && numAgg === 2) ? "Piedra" : (LOT_AGG_NAMES[slot] || slot);
        const m = lot.metrics || {};
        const raw = lot.rawLab || {};
        const rows = [];
        if (m.densBulk !== null) rows.push(["Densidad Aparente (δ)", `${m.densBulk} kg/m³`, "Registrado"]);
        if (m.rhoRel !== null) rows.push(["Densidad Relativa (ρ_rel)", `${m.rhoRel.toFixed(3)} g/cm³`, "Registrado"]);
        if (m.coefAporte !== null) rows.push(["Coeficiente de Aporte", `${m.coefAporte.toFixed(2)}`, "Registrado"]);
        if (m.humidityPct !== null) rows.push(["Humedad / Equiv. (H / Heq)", `${m.humidityPct.toFixed(2)}% (${m.equivMoistLm3 ?? 0} kg/m³)`, "Registrado"]);
        if (m.absorptionPct !== null) {
            const absSt = (raw.aggregateOriginType === "reciclado" && m.absorptionPct > 7.0)
                ? "Supera límite reciclado (7%)"
                : ((raw.aggregateOriginType !== "reciclado" && m.absorptionPct > 1.0) ? "Mayor a 1% (evaluar heladas)" : "Apto");
            rows.push(["Absorción de Agua (Ab)", `${m.absorptionPct.toFixed(2)}%`, absSt]);
        }
        if (m.mf !== null) rows.push(["Módulo de Finura (MF)", `${m.mf.toFixed(2)}`, `Norma ${lot.sieveStandard || "ASTM"}`]);

        const optTests = [];
        if (m.laCoef !== null) optTests.push(["Desgaste Los Ángeles", `${m.laCoef.toFixed(1)}%`, m.laCoef > 40 ? "No apto estructural" : (m.laCoef > 25 ? "No apto alta resistencia" : "Apto")]);
        if (m.iLajas !== null) optTests.push(["Índice de Lajas", `${m.iLajas.toFixed(1)}%`, m.iLajas > 35 ? "Excesivo (>35%)" : "Apto"]);
        if (m.cf !== null) optTests.push(["Coeficiente de Forma (Cf)", `${m.cf.toFixed(3)}`, m.cf >= 0.20 ? "Cúbica / Excelente" : (m.cf >= 0.15 ? "Aceptable" : "Acicular (<0.15)")]);
        if (m.sandDurabilityLoss !== null) optTests.push(["Durabilidad Sulfatos Arena", `${m.sandDurabilityLoss.toFixed(1)}%`, m.sandDurabilityLoss > 10 ? "No apto (>10%)" : "Apto"]);
        if (m.sandMortarRatio !== null) optTests.push(["Resistencia en Mortero Arena", `${m.sandMortarRatio.toFixed(1)}%`, m.sandMortarRatio < 95 ? "No apto (<95%)" : "Apto"]);
        if (m.finosPct !== null) {
            const fLimit = raw.finosType === "machaqueo" ? 16.0 : 6.0;
            optTests.push(["Contenido de Finos (<0.063 mm)", `${m.finosPct.toFixed(2)}%`, m.finosPct > fLimit ? `Supera límite (${fLimit}%)` : "Apto"]);
        }
        if (m.ea !== null) optTests.push(["Equivalente de Arena (EA)", `${m.ea.toFixed(1)}%`, m.ea < 70 ? "Rechazado (<70%)" : (m.ea < 75 ? "Solo ambiente no agresivo" : "Apto")]);
        if (m.chlorides !== null) {
            const cLim = raw.structureType === "pretensado" ? 0.03 : (raw.structureType === "masa" ? 0.15 : 0.05);
            optTests.push(["Cloruros (Cl⁻)", `${m.chlorides.toFixed(3)}%`, m.chlorides > cLim ? `Exceso (>${cLim}%)` : "Dentro de límite"]);
        }
        if (m.sulfates !== null) optTests.push(["Sulfatos (SO₃)", `${m.sulfates.toFixed(2)}%`, m.sulfates > 0.8 ? "Riesgo etringita (>0.8%)" : "Dentro de límite"]);
        if (m.rasMineralogy) {
            const rasMap = { sano: "Cuarzo sano (Estable)", deformado: "Cuarzo deformado (RAS largo plazo)", opalo: "Ópalo/Calcedonia (RAS corto plazo)", dolomitico: "Dolomítico (Álcali-carbonato)" };
            optTests.push(["Reactividad RAS", rasMap[m.rasMineralogy] || m.rasMineralogy, m.rasMineralogy === "sano" ? "Estable" : "Requiere precaución"]);
        }
        if (m.deltaS !== null) optTests.push(["Sulfuros Oxidables (ΔS)", `${m.deltaS.toFixed(2)}%`, m.deltaS > 0.25 ? "Crítico (>0.25%)" : "Dentro de límite"]);

        if (optTests.length < 8) anyOmitted = true;
        const allRows = [...rows, ...optTests];
        const h = lot.homogeneity || {};

        const pHead = aridosEl("p", { className: "calc-mem-text", style: { margin: "4px 0" } }, [
            aridosEl("strong", { text: `${slotName} — Lote #${lot.code} (${lot.label})` }),
            ` · Norma ${lot.sieveStandard || "ASTM"}`,
            (lot.iterations && lot.iterations.length > 1) ? " · Estadística: " : null,
            (lot.iterations && lot.iterations.length > 1) ? aridosEl("strong", { text: STAT_MODEL_LABELS[lot.statModel || "mean"] || "Media" }) : null,
            (lot.iterations && lot.iterations.length > 1) ? ` sobre ${h.activeCount}/${h.totalCount} réplicas (CV máx ${h.maxCV}%)` : null
        ]);

        const tbl = aridosEl("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "0.78rem", margin: "4px 0" } }, [
            aridosEl("thead", {}, [
                aridosEl("tr", {}, [
                    aridosEl("th", { style: { width: "45%" }, text: "Ensayo Realizado" }),
                    aridosEl("th", { style: { width: "27%" }, text: "Resultado" }),
                    aridosEl("th", { style: { width: "28%" }, text: "Evaluación" })
                ])
            ]),
            aridosEl("tbody", {}, allRows.map(rw => aridosEl("tr", {}, [
                aridosEl("td", { text: rw[0] }),
                aridosEl("td", { text: rw[1] }),
                aridosEl("td", { text: rw[2] })
            ])))
        ]);

        section.appendChild(aridosEl("div", { style: { marginBottom: "12px" } }, [pHead, tbl]));
    });

    if (anyOmitted) {
        section.appendChild(aridosEl("p", {
            className: "calc-mem-text",
            style: { fontSize: "0.75rem", color: "#64748b", marginTop: "4px" },
            text: "* Nota: Los ensayos complementarios no listados en las tablas precedentes no fueron informados en el laboratorio para los lotes correspondientes."
        }));
    }
    return section;
}

function getActiveMixLotsSummaryText() {
    const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const activeSlots = numAgg === 2 ? ["arena", "gravilla"]
        : (numAgg === 4 ? ["arena", "gravilla", "grava", "grava2"] : ["arena", "gravilla", "grava"]);
    const parts = [];
    activeSlots.forEach(slot => {
        const code = aridosLotsStore.selectedMixLots[slot];
        if (!code) return;
        const lot = findAggregateLotByCode(code);
        const slotName = (slot === "gravilla" && numAgg === 2) ? "Piedra" : (slot === "arena" ? "Arena" : (slot === "gravilla" ? "Gravilla" : (slot === "grava" ? "Grava" : "Grava 2")));
        parts.push(lot ? `${slotName} #${lot.code}${lot.archived ? " (Arch.)" : ""}` : `${slotName} #${code}`);
    });
    return parts.length > 0 ? parts.join(" · ") : "Valores base estándar";
}

function updateProdActiveLotsBadge() {
    const el = document.getElementById("prodActiveLotsBadge");
    if (el) {
        el.innerText = `Lotes activos: ${getActiveMixLotsSummaryText()}`;
    }
}

function applySelectedMixLotsToCalculator(shouldRecalc = true) {
    const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const activeSlots = numAgg === 2 ? ["arena", "gravilla"]
        : (numAgg === 4 ? ["arena", "gravilla", "grava", "grava2"] : ["arena", "gravilla", "grava"]);
    const idMap = {
        arena: ["moistSand", "absSand", "densSand", "coefSand"],
        gravilla: ["moistGravilla", "absGravilla", "densGravilla", "coefGravilla"],
        grava: ["moistGrava", "absGrava", "densGrava", "coefGrava"],
        grava2: ["moistGrava2", "absGrava2", "densGrava2", "coefGrava2"]
    };

    const selectedFamilies = new Set();
    let chosenStandard = null;

    ["arena", "gravilla", "grava", "grava2"].forEach(slot => {
        const code = aridosLotsStore.selectedMixLots[slot];
        const lot = findAggregateLotByCode(code);
        const [moistId, absId, densId, coefId] = idMap[slot];

        if (lot && lot.status !== "draft") {
            const m = lot.metrics || {};
            if (document.getElementById(moistId)) document.getElementById(moistId).value = Number(m.equivMoistLm3 ?? 0).toFixed(1);
            if (document.getElementById(absId)) document.getElementById(absId).value = Number(m.absorptionPct ?? 0).toFixed(1);
            if (document.getElementById(densId) && m.densBulk >= 100 && m.densBulk <= 5000) {
                document.getElementById(densId).value = Math.round(m.densBulk);
            }
            if (document.getElementById(coefId) && m.coefAporte >= 0.20 && m.coefAporte <= 1.00) {
                document.getElementById(coefId).value = Number(m.coefAporte).toFixed(2);
            }
            if (lot.sieves) {
                const activeSeriesFam = getSieveStandardFamily(document.getElementById("selectSieveSeries")?.value || "ASTM");
                const lotFam = getSieveStandardFamily(lot.sieveStandard || "ASTM");
                writeMainSievesMapForSlot(slot, lot.sieves, { isCrossNorm: activeSeriesFam !== lotFam });
            }
            if (activeSlots.includes(slot)) {
                const std = lot.sieveStandard || "ASTM";
                selectedFamilies.add(getSieveStandardFamily(std));
                if (!chosenStandard) chosenStandard = std;
            }
        } else {
            const baseData = EXAMPLE_ARIDOS_LAB_DATA[slot];
            const res = computeAridosAggregateParams(baseData);
            if (res) {
                if (document.getElementById(moistId) && res.equivMoist !== null) document.getElementById(moistId).value = res.equivMoist.toFixed(1);
                if (document.getElementById(absId) && res.absCoef !== null) document.getElementById(absId).value = res.absCoef.toFixed(1);
                if (document.getElementById(densId) && res.rhoConj !== null && res.rhoConj >= 0.10 && res.rhoConj <= 5.0) {
                    document.getElementById(densId).value = Math.round(res.rhoConj * 1000);
                }
                if (document.getElementById(coefId) && res.coefAporte !== null && res.coefAporte >= 0.20 && res.coefAporte <= 1.00) {
                    document.getElementById(coefId).value = res.coefAporte.toFixed(2);
                }
            }
            if (baseData && baseData.sieves) {
                writeMainSievesMapForSlot(slot, baseData.sieves);
            }
        }
    });

    const warnEl = document.getElementById("lblLotStandardWarning");
    if (selectedFamilies.size > 1) {
        if (warnEl) {
            warnEl.style.display = "block";
            warnEl.innerText = "⚠️ Mezclaste lotes ensayados con normas de tamices incompatibles (ASTM/IRAM vs UNE/ISO). Te sugerimos ensayar todos los áridos bajo la misma norma para una curva granulométrica fiel.";
        }
    } else {
        if (warnEl) warnEl.style.display = "none";
        if (chosenStandard) {
            syncSieveStandardUI(chosenStandard, false);
        }
    }

    updateActiveLotStatusBar();
    updateProdActiveLotsBadge();
    if (shouldRecalc && typeof calculateAndUpdate === "function") {
        calculateAndUpdate();
    }
}

function renderLabActiveSieves() {
    const tbody = document.getElementById("tableLabActiveSievesBody");
    if (!tbody) return;
    clearDomNode(tbody);

    const standard = document.getElementById("selectLabSieveStandard")?.value
        || document.getElementById("selectSieveSeries")?.value
        || "ASTM";
    const labelMap = SIEVE_SERIES_LABELS[standard] || SIEVE_SERIES_LABELS["ASTM"];
    
    const labelStandard = document.getElementById("labActiveSieveStandardLabel");
    if (labelStandard) labelStandard.innerText = getAridosSieveDisplayLabel();

    const isFine = (activeLabAggregate === "arena");
    let sieves = [];
    if (isFine) {
        if (standard === "UNE" || standard === "ISO") {
            sieves = [4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063, 0.0];
        } else { // IRAM, ASTM, ACI
            sieves = [9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075, 0.0];
        }
    } else { // Coarse (gravilla, grava, grava2)
        if (standard === "UNE" || standard === "ISO") {
            sieves = [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 0.0];
        } else { // IRAM, ASTM, ACI
            sieves = [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.0];
        }
    }

    if (!aridosLabData[activeLabAggregate].sieves) {
        aridosLabData[activeLabAggregate].sieves = {};
    }
    const storedMap = aridosLabData[activeLabAggregate].sieves;

    const sieveWeights = {};
    let totalWeight = 0;
    sieves.forEach(size => {
        let val = null;
        for (const k of Object.keys(storedMap)) {
            if (Math.abs(parseFloat(k) - size) < 0.01) {
                val = parseOptionalNum(storedMap[k]);
                break;
            }
        }
        sieveWeights[size] = val;
        if (val !== null && val > 0) totalWeight += val;
    });

    const nameMap = {
        "arena": "Arena (Árido Fino)",
        "gravilla": "Gravilla (Árido Grueso Intermedio)",
        "grava": "Grava (Árido Grueso Grande)",
        "grava2": "Grava 2 (4º Árido)"
    };
    const titleEl = document.getElementById("labActiveGranulometryTitle");
    if (titleEl) titleEl.innerText = `Granulometría de: ${nameMap[activeLabAggregate] || activeLabAggregate}`;

    let cumRetainedPct = 0;
    const missingSet = window.__aridosMissingSieves instanceof Set ? window.__aridosMissingSieves : null;
    sieves.forEach(size => {
        const rawVal = sieveWeights[size];
        const val = rawVal !== null && rawVal !== undefined ? valValOrZero(rawVal) : 0;
        function valValOrZero(x) { return x; }
        const partRetainedPct = totalWeight > 0 ? (val / totalWeight) * 100 : 0;
        
        if (size > 0) {
            cumRetainedPct += partRetainedPct;
        } else {
            cumRetainedPct = 100;
        }
        
        const passingPct = Math.max(0, 100 - cumRetainedPct);
        const labelKey = labelMap[size.toString()] ? size.toString() : size.toFixed(1);
        const label = labelMap[labelKey] || `${size} mm`;
        const isMissingReq = Boolean(size > 0 && missingSet && missingSet.has(size) && (rawVal === null || rawVal === undefined));

        const tr = aridosEl("tr", { dataset: { sieve: size } }, [
            aridosEl("td", { style: { textAlign: "left", fontWeight: "bold", padding: "6px 10px" }, text: label }),
            aridosEl("td", { style: { padding: "4px 6px" } }, [
                aridosEl("input", {
                    type: "text",
                    inputmode: "decimal",
                    "data-sieve-size": String(size),
                    value: (rawVal === null || rawVal === undefined) ? "" : String(rawVal),
                    placeholder: "0,0",
                    min: "0",
                    step: "any",
                    title: isMissingReq ? "Dato requerido para la norma activa — no existe en la norma anterior" : "",
                    className: `table-input lab-active-sieve-input${isMissingReq ? " norm-missing-field" : ""}`,
                    style: {
                        width: "100%", maxWidth: "105px", margin: "0 auto", display: "block",
                        textAlign: "center", fontWeight: "bold",
                        padding: "3px 6px", fontSize: "0.75rem"
                    }
                })
            ]),
            aridosEl("td", { style: { padding: "6px 10px", color: "var(--text-muted)" }, text: totalWeight > 0 ? partRetainedPct.toFixed(1) + "%" : "—" }),
            aridosEl("td", { style: { padding: "6px 10px", color: "var(--text-muted)" }, text: totalWeight > 0 ? (size > 0 ? cumRetainedPct.toFixed(1) : "100.0") + "%" : "—" }),
            aridosEl("td", { style: { padding: "6px 10px", fontWeight: "600", color: "var(--accent)" }, text: totalWeight > 0 ? (size > 0 ? passingPct.toFixed(1) : "0.0") + "%" : "—" })
        ]);
        
        const input = tr.querySelector(".lab-active-sieve-input");
        input.addEventListener("input", (e) => {
            const rawStr = String(e.target.value ?? "").trim();
            isEditingLabSieves = true;
            if (rawStr !== "" && window.__aridosMissingSieves instanceof Set) {
                window.__aridosMissingSieves.delete(size);
                input.classList.remove("norm-missing-field");
            }
            if (!aridosLabData[activeLabAggregate].sieves) {
                aridosLabData[activeLabAggregate].sieves = {};
            }
            if (!aridosLabData[activeLabAggregate].sievesByFamily) {
                aridosLabData[activeLabAggregate].sievesByFamily = {};
            }
            if (rawStr === "") {
                delete aridosLabData[activeLabAggregate].sieves[String(size)];
            } else {
                const newVal = parseOptionalNum(rawStr);
                if (newVal === null || newVal < 0) delete aridosLabData[activeLabAggregate].sieves[String(size)];
                else aridosLabData[activeLabAggregate].sieves[String(size)] = newVal;
            }
            const curFam = (standard === "UNE" || standard === "ISO") ? "UNE" : "ASTM";
            aridosLabData[activeLabAggregate].sievesByFamily[curFam] = { ...aridosLabData[activeLabAggregate].sieves };
            saveAridosLotToLocalStorage();
            recalculateLocalActiveSieves();
            setAridosFormDirtyState(true);
            isEditingLabSieves = false;
        });

        tbody.appendChild(tr);
    });

    recalculateLocalActiveSieves();
}

function recalculateLocalActiveSieves() {
    const tbody = document.getElementById("tableLabActiveSievesBody");
    if (!tbody) return;

    const standard = document.getElementById("selectLabSieveStandard")?.value
        || document.getElementById("selectSieveSeries")?.value
        || "ASTM";
    const isEuro = (standard === "UNE" || standard === "ISO");
    const fmSieveList = isEuro ? 
        [63.0, 31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125] : 
        [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];

    let totalWeight = 0;
    const rows = tbody.querySelectorAll("tr:not(.norm-locked-row)");
    rows.forEach(tr => {
        const input = tr.querySelector(".lab-active-sieve-input");
        const parsed = input ? parseOptionalNum(input.value) : null;
        const val = (parsed !== null && parsed >= 0) ? parsed : 0;
        totalWeight += val;
    });

    const elTotal = document.getElementById("labActiveTotalSample");
    if (elTotal) elTotal.innerText = totalWeight.toFixed(0);

    let cumRetainedPct = 0;
    let mfSum = 0;
    const tabla = [];

    rows.forEach(tr => {
        const size = parseFloat(tr.dataset.sieve);
        const input = tr.querySelector(".lab-active-sieve-input");
        const parsed = input ? parseOptionalNum(input.value) : null;
        const val = (parsed !== null && parsed >= 0) ? parsed : 0;
        
        const partRetainedPct = totalWeight > 0 ? (val / totalWeight) * 100 : 0;
        if (size > 0) {
            cumRetainedPct += partRetainedPct;
            if (fmSieveList.includes(size)) {
                mfSum += cumRetainedPct;
            }
        } else {
            cumRetainedPct = 100;
        }
        
        const passingPct = Math.max(0, 100 - cumRetainedPct);
        
        const cells = tr.cells;
        const tamizLbl = (cells.length >= 1 ? cells[0].innerText : `${size} mm`).trim();
        if (cells.length >= 5) {
            cells[2].innerText = totalWeight > 0 ? partRetainedPct.toFixed(1) + "%" : "—";
            cells[3].innerText = totalWeight > 0 ? (size > 0 ? cumRetainedPct.toFixed(1) : "100.0") + "%" : "—";
            cells[4].innerText = totalWeight > 0 ? (size > 0 ? passingPct.toFixed(1) : "0.0") + "%" : "—";
        }
        tabla.push({
            aberturaMm: size,
            tamiz: tamizLbl,
            retenidoG: val,
            retenidoParcialPct: Number(partRetainedPct.toFixed(2)),
            retenidoAcumuladoPct: size > 0 ? Number(cumRetainedPct.toFixed(2)) : 100,
            pasanteAcumuladoPct: size > 0 ? Number(passingPct.toFixed(2)) : 0
        });
    });

    const elMF = document.getElementById("labActiveCalculatedFM");
    const elClass = document.getElementById("labActiveFMClass");
    let mfCalc = null;
    if (totalWeight <= 0) {
        if (elMF) elMF.innerText = "—";
        if (elClass) {
            elClass.innerText = "Sin ensayar";
            elClass.style.color = "var(--text-muted)";
        }
    } else {
        const mf = mfSum / 100;
        mfCalc = Number(mf.toFixed(2));
        if (elMF) elMF.innerText = mf.toFixed(2);
        if (elClass) {
            elClass.style.color = "var(--accent)";
            if (activeLabAggregate === "arena") {
                if (mf < 2.30) elClass.innerText = "Arena Fina";
                else if (mf <= 3.10) elClass.innerText = "Arena Media";
                else elClass.innerText = "Arena Gruesa";
            } else {
                elClass.innerText = `Árido Grueso (MF: ${mf.toFixed(2)})`;
            }
        }
    }

    const curAggData = aridosLabData[activeLabAggregate] || {};
    const curEv = evaluateAggregateLabResults(activeLabAggregate, curAggData, curAggData.sieves, standard);
    updateFinosGranulometryCrossCheck(curEv?.finosPct ?? null, curAggData.sieves, standard);

    lastAridoGranulometrySnapshot = {
        tipoArido: activeLabAggregate || "arena",
        norma: standard,
        aathType: document.getElementById("selectLabAggregateAATHType")?.value || curAggData.aggregateAATHType || "",
        finosType: document.getElementById("selectFinosAggregateType")?.value || curAggData.finosType || "rodado",
        muestraTotalG: Number(totalWeight.toFixed(2)),
        mf: mfCalc,
        tabla
    };
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("aridos:granulometria-actualizada", { detail: lastAridoGranulometrySnapshot }));
    }
}

function computeAridosAggregateParams(d) {
    if (!d) return null;
    const mRecRaw = parseOptionalNum(d.mRec);
    const mLleno = parseOptionalNum(d.mLleno);
    const vRec = parseOptionalNum(d.vRec);
    const mRecEff = mRecRaw !== null ? mRecRaw : 0;
    const rhoConj = (mLleno !== null && vRec !== null && vRec > 0 && mLleno > mRecEff)
        ? ((mLleno - mRecEff) / (1000 * vRec))
        : null;

    const mSeco = parseOptionalNum(d.mSeco);
    const vAguaIni = parseOptionalNum(d.vAguaIni);
    const vAguaFin = parseOptionalNum(d.vAguaFin);
    const rhoRel = (mSeco !== null && mSeco > 0 && vAguaIni !== null && vAguaFin !== null && vAguaFin > vAguaIni)
        ? (mSeco / (vAguaFin - vAguaIni))
        : null;

    const mHumedo = parseOptionalNum(d.mHumedo);
    const mSecado = parseOptionalNum(d.mSecado);
    const mTaraRaw = parseOptionalNum(d.mTara);
    const mTaraEff = mTaraRaw !== null ? mTaraRaw : 0;
    const humidity = (mHumedo !== null && mSecado !== null && mSecado > mTaraEff && mHumedo >= mSecado)
        ? Math.max(0, ((mHumedo - mSecado) / (mSecado - mTaraEff)) * 100)
        : null;

    const mSss = parseOptionalNum(d.mSss);
    const mSecoEstufa = parseOptionalNum(d.mSecoEstufa);
    const absCoef = (mSss !== null && mSecoEstufa !== null && mSecoEstufa > 0 && mSss >= mSecoEstufa)
        ? Math.max(0, ((mSss - mSecoEstufa) / mSecoEstufa) * 100)
        : null;

    const equivMoist = (rhoConj !== null && humidity !== null)
        ? (rhoConj * 1000 * (humidity / 100))
        : null;

    const coefAporte = (rhoConj !== null && rhoRel !== null && rhoRel > 0.1)
        ? (rhoConj / rhoRel)
        : null;

    const oquedad = (rhoConj !== null && rhoRel !== null && rhoRel > 0)
        ? Math.max(0, Math.min(100, ((rhoRel - rhoConj) / rhoRel) * 100))
        : null;

    const vConj = parseOptionalNum(d.vConj);
    const vPasta = (oquedad !== null && vConj !== null && vConj > 0)
        ? ((oquedad / 100) * vConj)
        : null;

    return { rhoConj, rhoRel, humidity, absCoef, equivMoist, coefAporte, oquedad, vPasta };
}

function syncAllAridosToCalculator() {
    applySelectedMixLotsToCalculator(false);
}

function saveAridosLotToLocalStorage() {
    try {
        localStorage.setItem(ARIDOS_LOT_STORAGE_KEY, JSON.stringify({
            data: aridosLabData,
            meta: aridosLotMeta
        }));
    } catch (e) { /* ignore quota errors */ }
}

function loadAridosLotFromLocalStorage() {
    try {
        const raw = localStorage.getItem(ARIDOS_LOT_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.data) {
            ["arena", "gravilla", "grava", "grava2"].forEach(agg => {
                if (parsed.data[agg]) {
                    aridosLabData[agg] = { ...createEmptyAridosLabData(agg), ...parsed.data[agg] };
                }
            });
        }
        if (parsed && parsed.meta) {
            aridosLotMeta = { ...aridosLotMeta, ...parsed.meta };
        }
    } catch (e) { /* ignore parse errors */ }
}

function updateActiveLotStatusBar() {
    const sumEl = document.getElementById("lblActiveLotSummary");
    const tsEl = document.getElementById("lblMoistureLastUpdated");
    const labTsEl = document.getElementById("lblLabMoistureTimestamp");

    const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
    const arenaLot = findAggregateLotByCode(aridosLotsStore.selectedMixLots.arena);
    const coarseSlot = (numAgg === 2) ? "gravilla" : "grava";
    const coarseLot = findAggregateLotByCode(aridosLotsStore.selectedMixLots[coarseSlot]);

    const aRes = computeAridosAggregateParams(EXAMPLE_ARIDOS_LAB_DATA.arena);
    const gRes = computeAridosAggregateParams(EXAMPLE_ARIDOS_LAB_DATA[coarseSlot]);
    const aH = (arenaLot && arenaLot.metrics.humidityPct !== null) ? arenaLot.metrics.humidityPct : (aRes && aRes.humidity !== null ? aRes.humidity : 0);
    const aD = (arenaLot && arenaLot.metrics.densBulk !== null) ? arenaLot.metrics.densBulk : (aRes && aRes.rhoConj !== null ? Math.round(aRes.rhoConj * 1000) : 1650);
    const gH = (coarseLot && coarseLot.metrics.humidityPct !== null) ? coarseLot.metrics.humidityPct : (gRes && gRes.humidity !== null ? gRes.humidity : 0);
    const gD = (coarseLot && coarseLot.metrics.densBulk !== null) ? coarseLot.metrics.densBulk : (gRes && gRes.rhoConj !== null ? Math.round(gRes.rhoConj * 1000) : 1530);

    const aTag = arenaLot ? `Arena #${arenaLot.code}` : "Arena (Base)";
    const gTag = coarseLot ? `${numAgg === 2 ? "Piedra" : "Grava"} #${coarseLot.code}` : `${numAgg === 2 ? "Piedra" : "Grava"} (Base)`;

    if (sumEl) {
        sumEl.innerText = `${aTag}: H=${Number(aH).toFixed(1)}% (δ=${Math.round(aD)}) · ${gTag}: H=${Number(gH).toFixed(1)}% (δ=${Math.round(gD)})`;
    }

    const latestTs = (arenaLot && arenaLot.moistureUpdatedAt)
        || (coarseLot && coarseLot.moistureUpdatedAt)
        || aridosLotMeta.lastMoistureUpdatedAt;
    let tsText = "Humedad: sin registrar hoy";
    if (latestTs) {
        const dt = new Date(latestTs);
        if (!isNaN(dt.getTime())) {
            const today = new Date().toDateString() === dt.toDateString();
            const hhmm = dt.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
            tsText = today ? `Humedad medida hoy (${hhmm})` : `Última humedad: ${dt.toLocaleDateString("es-AR")} ${hhmm}`;
        }
    }
    if (tsEl) tsEl.innerText = tsText;
    if (labTsEl) labTsEl.innerText = tsText;
}

function initAridosLab() {
    const selectAggregate = document.getElementById("selectLabActiveAggregate");
    if (!selectAggregate) return;

    captureDefaultSievesFromMainTable();
    loadAridosLotFromLocalStorage();
    loadAridosLotsStore();

    // Si quedó algún lote "En curso" (incompleto) guardado sin archivar, abrir automáticamente el más reciente para retomarlo
    const draftLots = aridosLotsStore.lots
        .filter(l => !l.archived && l.status === "draft")
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

    if (draftLots.length > 0) {
        loadAggregateLotForEditing(draftLots[0].code);
        if (typeof showToast === "function") {
            showToast(`Se retomó el lote en curso #${draftLots[0].code} (${draftLots[0].label}).`, "info");
        }
    } else {
        activeLabAggregate = selectAggregate.value;
        loadAridosLabStateToUI(activeLabAggregate);
    }

    syncSieveStandardUI(document.getElementById("selectSieveSeries")?.value || "ASTM", true);
    updateLotEditorBadgeUI();
    renderAggregateLotsTable();
    populateMixLotDropdowns();
    applySelectedMixLotsToCalculator(false);
    renderDailyMoistureHistoryUI(draftLots.length > 0 ? draftLots[0] : null);
    setAridosFormDirtyState(false);
    refreshAridosCloudBridge();
    window.addEventListener("aridos:store-ready", () => {
        refreshAridosCloudBridge();
        if (window.AridosHistoryStore && typeof window.AridosHistoryStore.subscribeAridosAuthChanges === "function") {
            window.AridosHistoryStore.subscribeAridosAuthChanges(() => refreshAridosCloudBridge());
        }
    });
    if (window.AridosHistoryStore && typeof window.AridosHistoryStore.subscribeAridosAuthChanges === "function") {
        window.AridosHistoryStore.subscribeAridosAuthChanges(() => refreshAridosCloudBridge());
    }

    document.getElementById("selectLabSieveStandard")?.addEventListener("change", (e) => {
        const std = e.target.value || "ASTM";
        const anyLocked = Object.values(aridosLotsStore.selectedMixLots).some(Boolean);
        if (!anyLocked) {
            syncSieveStandardUI(std, true);
            calculateAndUpdate();
        } else {
            renderLabActiveSieves();
        }
    });
    document.getElementById("btnSaveNewAridoLot")?.addEventListener("click", saveNewAggregateLot);
    document.getElementById("btnUpdateExistingAridoLot")?.addEventListener("click", () => updateExistingAggregateLot(false));
    document.getElementById("btnStartBlankLot")?.addEventListener("click", startNewBlankLot);
    document.getElementById("btnLoadExampleLab")?.addEventListener("click", loadExampleIntoActiveLab);
    document.getElementById("selectOpenExistingLot")?.addEventListener("change", (e) => {
        if (e.target.value) {
            loadAggregateLotForEditing(e.target.value);
        } else {
            startNewBlankLot();
        }
    });
    document.getElementById("selectLotStatModel")?.addEventListener("change", (e) => {
        if (!editingLotCode) return;
        const lot = findAggregateLotByCode(editingLotCode);
        if (!lot) return;
        lot.statModel = e.target.value || "mean";
        consolidateLotIterations(lot);
        saveAridosLotsStore();
        renderAggregateLotsTable();
        populateMixLotDropdowns();
        renderLotIterationsPanel(lot);
        if (Object.values(aridosLotsStore.selectedMixLots).includes(lot.code)) {
            applySelectedMixLotsToCalculator(true);
        }
        if (typeof showToast === "function") {
            showToast(`Modelo estadístico actualizado a "${STAT_MODEL_LABELS[lot.statModel] || lot.statModel}".`, "info");
        }
    });

    // Listeners del modal de confirmación (Reemplazar vs Nueva Iteración vs Cancelar)
    document.getElementById("btnLotConfirmCancel")?.addEventListener("click", closeLotUpdateConfirmModal);
    document.getElementById("btnLotConfirmCloseX")?.addEventListener("click", closeLotUpdateConfirmModal);
    document.getElementById("btnLotConfirmReplace")?.addEventListener("click", () => {
        if (!pendingLotUpdateContext) return;
        const { lot, payload, diff, targetIterId } = pendingLotUpdateContext;
        applyLotUpdateMutation(lot, payload, "replace", targetIterId, diff.moistureChanged);
        closeLotUpdateConfirmModal();
        if (typeof showToast === "function") {
            showToast(`Lote #${lot.code} actualizado (ensayo anterior reemplazado).`, "success");
        }
    });
    document.getElementById("btnLotConfirmAddIter")?.addEventListener("click", () => {
        if (!pendingLotUpdateContext) return;
        const { lot, payload, diff, targetIterId } = pendingLotUpdateContext;
        applyLotUpdateMutation(lot, payload, "add_iteration", targetIterId, diff.moistureChanged);
        closeLotUpdateConfirmModal();
        if (typeof showToast === "function") {
            showToast(`Nueva iteración (Réplica #${lot.iterations.length}) sumada al Lote #${lot.code}.`, "success");
        }
    });

    document.getElementById("chkShowArchivedLots")?.addEventListener("change", renderAggregateLotsTable);
    document.getElementById("btnExportLotsJson")?.addEventListener("click", exportAggregateLotsJSON);
    document.getElementById("btnImportLotsJson")?.addEventListener("click", () => {
        document.getElementById("inputImportLotsJson")?.click();
    });
    document.getElementById("inputImportLotsJson")?.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) importAggregateLotsJSON(file);
        e.target.value = "";
    });

    document.querySelectorAll(".mix-lot-select").forEach(sel => {
        sel.addEventListener("change", () => {
            const slot = sel.dataset.slot;
            if (!slot) return;
            const chosen = sel.value || "";
            if (chosen) {
                const chosenLot = findAggregateLotByCode(chosen);
                if (chosenLot && chosenLot.status === "draft") {
                    sel.value = aridosLotsStore.selectedMixLots[slot] || "";
                    showToast(`El lote #${chosen} está "En curso" (incompleto) y no puede usarse hasta terminar sus básicos.`, "warning");
                    return;
                }
                const numAgg = parseInt(document.getElementById("selectNumAggregates")?.value || "3", 10);
                const activeSlots = numAgg === 2 ? ["arena", "gravilla"]
                    : (numAgg === 4 ? ["arena", "gravilla", "grava", "grava2"] : ["arena", "gravilla", "grava"]);
                const dupSlot = activeSlots.find(s => s !== slot && aridosLotsStore.selectedMixLots[s] === chosen);
                if (dupSlot) {
                    sel.value = aridosLotsStore.selectedMixLots[slot] || "";
                    showToast(`El lote #${chosen} ya está seleccionado en otro árido de esta mezcla.`, "warning");
                    return;
                }
            }
            aridosLotsStore.selectedMixLots[slot] = chosen;
            saveAridosLotsStore();
            populateMixLotDropdowns();
            applySelectedMixLotsToCalculator(true);
        });
    });

    selectAggregate.addEventListener("change", (e) => {
        try {
            saveAridosLabStateFromUI(activeLabAggregate);
            activeLabAggregate = e.target.value;
            loadAridosLabStateToUI(activeLabAggregate);
            calculateAridosLab();
            renderLabActiveSieves();
        } catch (err) {
            console.error("Error in selectLabActiveAggregate change listener:", err);
            const msg = `Error al cambiar árido: ${err.message} (Línea: ${err.lineNumber || err.line || 'N/D'})`;
            if (typeof showToast === "function") {
                showToast(msg, "error", 20000);
            } else {
                alert(msg);
            }
        }
    });

    const selectAATH = document.getElementById("selectLabAggregateAATHType");
    if (selectAATH) {
        selectAATH.addEventListener("change", () => {
            saveAridosLabStateFromUI(activeLabAggregate);
            calculateAridosLab();
            setAridosFormDirtyState(true);
            if (lastAridoGranulometrySnapshot) {
                lastAridoGranulometrySnapshot = {
                    ...lastAridoGranulometrySnapshot,
                    aathType: selectAATH.value || ""
                };
                window.dispatchEvent(new CustomEvent("aridos:granulometria-actualizada", { detail: lastAridoGranulometrySnapshot }));
            }
            if (typeof calculateAndUpdate === "function") {
                calculateAndUpdate();
            }
        });
    }

    // Sub-tab Switching Logic inside Laboratorio de Áridos
    document.querySelectorAll(".sub-tab-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const parent = btn.closest(".sub-nav-tabs");
            if (parent) {
                parent.querySelectorAll(".sub-tab-btn").forEach(b => b.classList.remove("active"));
            }
            btn.classList.add("active");
            
            const subtabName = btn.getAttribute("data-subtab");
            const tabContentContainer = btn.closest("#tab-laboratorio-aridos");
            if (tabContentContainer) {
                tabContentContainer.querySelectorAll(".sub-tab-content").forEach(content => {
                    content.classList.remove("active");
                });
            }
            
            const activeContent = document.getElementById(`subtab-${subtabName}`);
            if (activeContent) {
                activeContent.classList.add("active");
            }
            if (subtabName === "mecanica") {
                requestAnimationFrame(() => {
                    window.AridosCharts?.resizeAridosCharts?.();
                });
            }
        });
    });

    const inputs = [
        "inputMrec", "inputMlleno", "inputVrec",
        "inputMseco", "inputVaguaIni", "inputVaguaFin", "inputVconj",
        "inputMhumedo", "inputMsecado", "inputMtara", "selectSandType", "inputVdesignSeco",
        "inputLAInitial", "inputLAFinal", "inputFinosMuestra", "inputFinosOlla", "selectFinosAggregateType",
        "inputEAArcilla", "inputEAArena", "selectConcreteStructureType", "inputChlorides", "inputSulfates",
        // Module 5
        "selectAggregateOriginType", "inputMsss", "inputMsecoEstufa",
        // Module 6
        "inputMallasTotal", "inputBarrasPasa", "inputVgranos", "inputSumL3",
        // Sand specific mechanics
        "inputSandDurabilityLoss", "inputSandMortarRatio",
        // Module 7
        "selectRASMineralogy", "inputStotal"
    ];

    const moistureIds = new Set(["inputMhumedo", "inputMsecado", "inputMtara"]);
    inputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            const onLabFieldEdit = () => {
                if (moistureIds.has(id)) {
                    aridosLotMeta.lastMoistureUpdatedAt = new Date().toISOString();
                }
                calculateAridosLab();
                saveAridosLabStateFromUI(activeLabAggregate);
                saveAridosLotToLocalStorage();
                updateActiveLotStatusBar();
                saveHistoryState("lab");
                setAridosFormDirtyState(true);
                if (id === "selectFinosAggregateType" && lastAridoGranulometrySnapshot) {
                    lastAridoGranulometrySnapshot = {
                        ...lastAridoGranulometrySnapshot,
                        finosType: document.getElementById("selectFinosAggregateType")?.value || "rodado"
                    };
                    window.dispatchEvent(new CustomEvent("aridos:granulometria-actualizada", { detail: lastAridoGranulometrySnapshot }));
                }
            };
            el.addEventListener("input", onLabFieldEdit);
            el.addEventListener("change", onLabFieldEdit);
        }
    });

    const btnToggleCaliperAssistant = document.getElementById("btnToggleCaliperAssistant");
    const caliperAssistantContainer = document.getElementById("caliperAssistantContainer");
    if (btnToggleCaliperAssistant && caliperAssistantContainer) {
        btnToggleCaliperAssistant.addEventListener("click", () => {
            const isHidden = caliperAssistantContainer.style.display === "none";
            caliperAssistantContainer.style.display = isHidden ? "block" : "none";
            if (isHidden) {
                const n = parseInt(document.getElementById("selectCaliperSampleSize")?.value) || 20;
                renderCaliperParticleGrid(n);
            }
        });
    }

    const selectCaliperSampleSize = document.getElementById("selectCaliperSampleSize");
    if (selectCaliperSampleSize) {
        selectCaliperSampleSize.addEventListener("change", (e) => {
            const n = parseInt(e.target.value) || 20;
            renderCaliperParticleGrid(n);
        });
    }

    const inputCaliperMeasuredVol = document.getElementById("inputCaliperMeasuredVol");
    if (inputCaliperMeasuredVol) {
        inputCaliperMeasuredVol.addEventListener("input", () => {
            const n = parseInt(document.getElementById("selectCaliperSampleSize")?.value) || 20;
            updateCaliperCalculations(n);
        });
    }

    const btnApplyCaliperCalc = document.getElementById("btnApplyCaliperCalc");
    if (btnApplyCaliperCalc) {
        btnApplyCaliperCalc.addEventListener("click", () => {
            const n = parseInt(document.getElementById("selectCaliperSampleSize")?.value) || 20;
            const slice = caliperParticlesData.slice(0, n);
            let sumL3_cm = 0;
            slice.forEach(l_mm => {
                const l_cm = l_mm / 10.0;
                sumL3_cm += Math.pow(l_cm, 3);
            });

            // Read actual measured volume of the N grains
            const vMuestra = parseNumInput(document.getElementById("inputCaliperMeasuredVol")?.value, 35.0);

            // Scale to 20 grains standard if n != 20
            const scaleFactor = 20.0 / n;
            const scaledSumL3 = sumL3_cm * scaleFactor;
            const scaledV20 = vMuestra * scaleFactor;

            const inputVgranos = document.getElementById("inputVgranos");
            const inputSumL3 = document.getElementById("inputSumL3");
            if (inputVgranos) {
                inputVgranos.value = scaledV20.toFixed(1);
                inputVgranos.dispatchEvent(new Event("input"));
            }
            if (inputSumL3) {
                inputSumL3.value = scaledSumL3.toFixed(1);
                inputSumL3.dispatchEvent(new Event("input"));
            }
            showToast(`Valores inyectados: V₂₀ = ${scaledV20.toFixed(1)} cm³, ΣLᵢ³ = ${scaledSumL3.toFixed(1)} cm³ (Muestra de ${n} granos).`);
        });
    }

    renderCaliperParticleGrid(20);

    calculateAridosLab();
}

let caliperParticlesData = [26, 25, 27, 28, 26, 25, 26, 27, 29, 26, 25, 27, 26, 28, 25, 26, 27, 26, 28, 25];

function renderCaliperParticleGrid(n) {
    const grid = document.getElementById("caliperParticleGrid");
    if (!grid) return;
    clearDomNode(grid);
    
    while (caliperParticlesData.length < n) {
        caliperParticlesData.push(26);
    }
    
    for (let i = 0; i < n; i++) {
        const item = aridosEl("div", {
            style: {
                background: "rgba(255,255,255,0.02)", padding: "4px",
                borderRadius: "4px", border: "1px solid var(--border-color)", textAlign: "center"
            }
        }, [
            aridosEl("div", {
                style: { fontSize: "0.65rem", color: "var(--text-muted)", fontWeight: "bold", marginBottom: "2px" },
                text: `Grano #${i + 1}`
            }),
            aridosEl("input", {
                type: "text",
                inputmode: "decimal",
                autocomplete: "off",
                "aria-label": `Dimensión máxima Grano #${i + 1} (mm)`,
                placeholder: "ej. 26,0",
                className: "caliper-particle-input form-input",
                dataset: { index: i },
                value: String(caliperParticlesData[i]),
                style: { height: "24px", padding: "2px 4px", fontSize: "0.75rem", textAlign: "center", width: "100%" },
                min: "1",
                step: "0.5"
            })
        ]);
        grid.appendChild(item);
    }

    grid.querySelectorAll(".caliper-particle-input").forEach(input => {
        input.addEventListener("input", (e) => {
            const idx = parseInt(e.target.getAttribute("data-index"));
            const val = parseNumInput(e.target.value, 0);
            caliperParticlesData[idx] = val;
            updateCaliperCalculations(n);
        });
    });

    updateCaliperCalculations(n);
}

function updateCaliperCalculations(n) {
    const slice = caliperParticlesData.slice(0, n);
    let sumL3_cm = 0;
    let sumL = 0;
    
    slice.forEach(l_mm => {
        sumL += l_mm;
        const l_cm = l_mm / 10.0;
        sumL3_cm += Math.pow(l_cm, 3);
    });

    const avgL = n > 0 ? (sumL / n) : 0;
    const vMuestra = parseNumInput(document.getElementById("inputCaliperMeasuredVol")?.value, 35.0);
    const cf = sumL3_cm > 0 ? (6.0 * vMuestra) / (Math.PI * sumL3_cm) : 0;

    if (document.getElementById("caliperAvgL")) document.getElementById("caliperAvgL").innerText = avgL.toFixed(1);
    if (document.getElementById("caliperSumL3")) document.getElementById("caliperSumL3").innerText = sumL3_cm.toFixed(1);
    if (document.getElementById("caliperResultCf")) document.getElementById("caliperResultCf").innerText = cf.toFixed(3);
}

function saveAridosLabStateFromUI(agg) {
    if (!aridosLabData[agg]) return;
    const fields = {
        mRec: "inputMrec", mLleno: "inputMlleno", vRec: "inputVrec",
        mSeco: "inputMseco", vAguaIni: "inputVaguaIni", vAguaFin: "inputVaguaFin",
        vConj: "inputVconj",
        mHumedo: "inputMhumedo", mSecado: "inputMsecado", mTara: "inputMtara",
        sandType: "selectSandType", vDesignSeco: "inputVdesignSeco",
        laInitial: "inputLAInitial", laFinal: "inputLAFinal",
        finosMuestra: "inputFinosMuestra", finosOlla: "inputFinosOlla", finosType: "selectFinosAggregateType",
        eaArcilla: "inputEAArcilla", eaArena: "inputEAArena",
        structureType: "selectConcreteStructureType", chlorides: "inputChlorides", sulfates: "inputSulfates",
        // Module 5
        mSss: "inputMsss", mSecoEstufa: "inputMsecoEstufa", aggregateOriginType: "selectAggregateOriginType",
        // Module 6
        mallasTotal: "inputMallasTotal", barrasPasa: "inputBarrasPasa", vGranos: "inputVgranos", sumL3: "inputSumL3",
        // Module 7
        rasMineralogy: "selectRASMineralogy", sTotal: "inputStotal",
        // Sand specific
        sandDurabilityLoss: "inputSandDurabilityLoss",
        sandMortarRatio: "inputSandMortarRatio",
        // AATH classification
        aggregateAATHType: "selectLabAggregateAATHType"
    };
    for (let key in fields) {
        const el = document.getElementById(fields[key]);
        if (el) {
            if (el.type === "number") {
                aridosLabData[agg][key] = parseOptionalNum(el.value);
            } else {
                aridosLabData[agg][key] = el.value;
            }
        }
    }
}

function updateLabMecanicaVisibility(agg) {
    const containerCoarse = document.getElementById("containerLabMecanicaCoarse");
    const containerFine = document.getElementById("containerLabMecanicaFine");
    if (containerCoarse && containerFine) {
        if (agg === "arena") {
            containerCoarse.style.display = "none";
            containerFine.style.display = "grid";
        } else {
            containerCoarse.style.display = "grid";
            containerFine.style.display = "none";
        }
    }
}

function loadAridosLabStateToUI(agg) {
    if (!aridosLabData[agg]) return;
    const fields = {
        mRec: "inputMrec", mLleno: "inputMlleno", vRec: "inputVrec",
        mSeco: "inputMseco", vAguaIni: "inputVaguaIni", vAguaFin: "inputVaguaFin",
        vConj: "inputVconj",
        mHumedo: "inputMhumedo", mSecado: "inputMsecado", mTara: "inputMtara",
        sandType: "selectSandType", vDesignSeco: "inputVdesignSeco",
        laInitial: "inputLAInitial", laFinal: "inputLAFinal",
        finosMuestra: "inputFinosMuestra", finosOlla: "inputFinosOlla", finosType: "selectFinosAggregateType",
        eaArcilla: "inputEAArcilla", eaArena: "inputEAArena",
        structureType: "selectConcreteStructureType", chlorides: "inputChlorides", sulfates: "inputSulfates",
        // Module 5
        mSss: "inputMsss", mSecoEstufa: "inputMsecoEstufa", aggregateOriginType: "selectAggregateOriginType",
        // Module 6
        mallasTotal: "inputMallasTotal", barrasPasa: "inputBarrasPasa", vGranos: "inputVgranos", sumL3: "inputSumL3",
        // Module 7
        rasMineralogy: "selectRASMineralogy", sTotal: "inputStotal",
        // Sand specific
        sandDurabilityLoss: "inputSandDurabilityLoss",
        sandMortarRatio: "inputSandMortarRatio",
        // Origin classification
        aggregateAATHType: "selectLabAggregateAATHType"
    };
    for (let key in fields) {
        const el = document.getElementById(fields[key]);
        if (el) {
            const val = aridosLabData[agg][key];
            el.value = (val === null || val === undefined) ? "" : String(val);
        }
    }
    
    const containerKentInput = document.getElementById("containerKentInput");
    const containerKentResults = document.getElementById("containerKentResults");
    if (containerKentInput && containerKentResults) {
        if (agg === "arena") {
            containerKentInput.style.display = "block";
            containerKentResults.style.display = "flex";
        } else {
            containerKentInput.style.display = "none";
            containerKentResults.style.display = "none";
        }
    }
    
    const cardEA = document.getElementById("cardLabEquivalenteArena");
    if (cardEA) {
        cardEA.style.display = (agg === "arena") ? "block" : "none";
    }

    updateLabMecanicaVisibility(agg);
}

function setMutedBadge(badgeEl, text = "Sin ensayar") {
    if (!badgeEl) return;
    badgeEl.className = "badge-container badge-muted";
    badgeEl.innerText = text;
}

function calculateAridosLab() {
    saveAridosLabStateFromUI(activeLabAggregate);
    const std = document.getElementById("selectLabSieveStandard")?.value
        || document.getElementById("selectSieveSeries")?.value
        || "ASTM";
    const curData = aridosLabData[activeLabAggregate] || createEmptyAridosLabData(activeLabAggregate);
    const ev = evaluateAggregateLabResults(activeLabAggregate, curData, curData.sieves, std);

    const setElText = (id, txt) => {
        const el = document.getElementById(id);
        if (el) el.innerText = txt;
    };

    // Módulos 1 & 2: Densidades, oquedad y pasta
    setElText("resRhoConj", ev.rhoConj !== null ? ev.rhoConj.toFixed(3) : "—");
    setElText("resRhoRel", ev.rhoRel !== null ? ev.rhoRel.toFixed(3) : "—");
    setElText("resOquedad", ev.oquedad !== null ? ev.oquedad.toFixed(1) : "—");
    setElText("resVPasta", ev.vPasta !== null ? ev.vPasta.toFixed(1) : "—");

    // Módulo 3: Humedad y Esponjamiento
    const sandType = document.getElementById("selectSandType")?.value || "auto";
    const vDesignSeco = parseOptionalNum(document.getElementById("inputVdesignSeco")?.value);
    const arenaSieves = (aridosLabData.arena && aridosLabData.arena.sieves) || {};
    const arenaSieveWeight = computeSieveTotalWeight(arenaSieves);
    const mfSand = arenaSieveWeight > 0 ? computeSieveFinenessModulus(arenaSieves, std) : null;

    let effectiveSandType = sandType;
    if (sandType === "auto" && mfSand !== null) {
        if (mfSand < 2.30) effectiveSandType = "fina";
        else if (mfSand <= 3.10) effectiveSandType = "media";
        else effectiveSandType = "gruesa";
    }

    const elSandMFClass = document.getElementById("resSandMFClass");
    if (mfSand === null && sandType === "auto") {
        setElText("resSandMF", "—");
        if (elSandMFClass) {
            elSandMFClass.innerText = "Sin tamizar";
            elSandMFClass.style.color = "var(--text-muted)";
        }
    } else {
        setElText("resSandMF", mfSand !== null ? mfSand.toFixed(2) : "Manual");
        if (elSandMFClass) {
            elSandMFClass.style.color = "var(--accent)";
            elSandMFClass.innerText = effectiveSandType === "fina"
                ? "Arena Fina (MF < 2.30)"
                : (effectiveSandType === "gruesa" ? "Arena Gruesa (MF > 3.10)" : "Arena Media (MF 2.30 - 3.10)");
        }
    }

    let Hp = 6.0, Sp = 0.30;
    if (effectiveSandType === "fina") { Hp = 8.5; Sp = 0.40; }
    else if (effectiveSandType === "gruesa") { Hp = 5.0; Sp = 0.25; }

    if (ev.humidity !== null) {
        setElText("resSandMoisture", ev.humidity.toFixed(2));
        if (mfSand !== null || sandType !== "auto") {
            const swell = Math.max(0, - (Sp / (Hp * Hp)) * (ev.humidity * ev.humidity) + ((2.0 * Sp) / Hp) * ev.humidity);
            const kEnt = 1.0 + swell;
            setElText("resKent", kEnt.toFixed(2));
            setElText("resVObra", vDesignSeco !== null ? (vDesignSeco * kEnt).toFixed(1) : "—");
        } else {
            setElText("resKent", "—");
            setElText("resVObra", "—");
        }
    } else {
        setElText("resSandMoisture", "—");
        setElText("resKent", "—");
        setElText("resVObra", "—");
    }
    setElText("resMoistEquivalent", ev.equivMoist !== null ? ev.equivMoist.toFixed(1) : "—");

    // Módulo 5: Absorción
    const aggregateOriginType = document.getElementById("selectAggregateOriginType")?.value || "natural";
    const badgeAbsorcion = document.getElementById("badgeAbsorcion");
    if (ev.absCoef === null) {
        setElText("resAbsCoef", "—");
        setMutedBadge(badgeAbsorcion);
    } else {
        setElText("resAbsCoef", ev.absCoef.toFixed(2));
        if (badgeAbsorcion) {
            badgeAbsorcion.className = "badge-container";
            if (aggregateOriginType === "reciclado" && ev.absCoef > 7.0) {
                badgeAbsorcion.innerText = "🚨 El árido reciclado supera el límite de absorción normativo (7.0%)";
                badgeAbsorcion.classList.add("badge-danger");
            } else if (aggregateOriginType === "natural" && ev.absCoef > 1.0) {
                badgeAbsorcion.innerText = "⚠️ Árido con absorción mayor al 1%. Evaluar riesgo hielo-deshielo";
                badgeAbsorcion.classList.add("badge-warning");
            } else {
                badgeAbsorcion.innerText = "✔️ Apto";
                badgeAbsorcion.classList.add("badge-success");
            }
        }
    }

    // Mecánica y geométrica específica
    if (activeLabAggregate === "arena") {
        const badgeDurability = document.getElementById("badgeSandDurability");
        if (ev.sandDurabilityLoss === null) {
            setElText("resSandDurabilityLoss", "—");
            setMutedBadge(badgeDurability);
        } else {
            setElText("resSandDurabilityLoss", ev.sandDurabilityLoss.toFixed(1));
            if (badgeDurability) {
                badgeDurability.className = "badge-container";
                if (ev.sandDurabilityLoss > 10.0) {
                    badgeDurability.innerText = "🚨 No Apto (> 10% pérdida con Sulfato de Sodio). Riesgo de desintegración por intemperismo";
                    badgeDurability.classList.add("badge-danger");
                } else {
                    badgeDurability.innerText = "✔️ Apto (≤ 10% pérdida)";
                    badgeDurability.classList.add("badge-success");
                }
            }
        }

        const badgeMortar = document.getElementById("badgeSandMortar");
        if (ev.sandMortarRatio === null) {
            setElText("resSandMortarRatio", "—");
            setMutedBadge(badgeMortar);
        } else {
            setElText("resSandMortarRatio", ev.sandMortarRatio.toFixed(1));
            if (badgeMortar) {
                badgeMortar.className = "badge-container";
                if (ev.sandMortarRatio < 95.0) {
                    badgeMortar.innerText = "🚨 No Apto (< 95% resistencia vs. patrón). Interferencia por impurezas orgánicas o mecánicas";
                    badgeMortar.classList.add("badge-danger");
                } else {
                    badgeMortar.innerText = "✔️ Apto (≥ 95% de resistencia)";
                    badgeMortar.classList.add("badge-success");
                }
            }
        }
    } else {
        const badgeLajas = document.getElementById("badgeLajas");
        if (ev.iLajas === null) {
            setElText("resILajas", "—");
            setMutedBadge(badgeLajas);
        } else {
            setElText("resILajas", ev.iLajas.toFixed(1));
            if (badgeLajas) {
                badgeLajas.className = "badge-container";
                if (ev.iLajas > 35.0) {
                    badgeLajas.innerText = "🚨 Índice de lajas excesivo (> 35%). Riesgo de pérdida de docilidad";
                    badgeLajas.classList.add("badge-danger");
                } else {
                    badgeLajas.innerText = "✔️ Apto";
                    badgeLajas.classList.add("badge-success");
                }
            }
        }

        const badgeForma = document.getElementById("badgeForma");
        const rheologyFormaImpact = document.getElementById("rheologyFormaImpact");
        if (ev.cf === null) {
            setElText("resCf", "—");
            setMutedBadge(badgeForma);
            if (rheologyFormaImpact) clearDomNode(rheologyFormaImpact);
        } else {
            setElText("resCf", ev.cf.toFixed(3));
            if (badgeForma) {
                badgeForma.className = "badge-container";
                if (ev.cf >= 0.20) {
                    badgeForma.innerText = "🟢 Forma Cúbica / Excelente (C_f ≥ 0.20). Mínima fricción interna";
                    badgeForma.classList.add("badge-success");
                    if (rheologyFormaImpact) {
                        clearDomNode(rheologyFormaImpact);
                        rheologyFormaImpact.append(
                            "✨ ",
                            aridosEl("strong", { text: "Reología Óptima:" }),
                            " La forma cúbica favorece la fluidez y reduce la demanda de agua de amasado."
                        );
                    }
                } else if (ev.cf >= 0.15) {
                    badgeForma.innerText = "🟡 Forma Aceptable Normativa (0.15 ≤ C_f < 0.20). Apto para hormigón estructurado";
                    badgeForma.classList.add("badge-warning");
                    if (rheologyFormaImpact) {
                        clearDomNode(rheologyFormaImpact);
                        rheologyFormaImpact.append(
                            "ℹ️ ",
                            aridosEl("strong", { text: "Docilidad Normal:" }),
                            " Cumple los requisitos estándar de forma (UNE-EN 933-4 / método volumétrico UNE 7238)."
                        );
                    }
                } else {
                    badgeForma.innerText = "🚨 Forma Inadecuada / Acicular (C_f < 0.15). Partículas laminares";
                    badgeForma.classList.add("badge-danger");
                    if (rheologyFormaImpact) {
                        clearDomNode(rheologyFormaImpact);
                        rheologyFormaImpact.append(
                            "⚠️ ",
                            aridosEl("strong", { text: "Alerta Reológica:" }),
                            " Excesiva fricción por lajas. Se sugiere aumentar aditivo plastificante en +0.15% o ajustar agua (+4 L/m³)."
                        );
                    }
                }
            }
        }

        const badgeLA = document.getElementById("badgeLA");
        if (ev.laCoef === null) {
            setElText("resLACoef", "—");
            setMutedBadge(badgeLA);
        } else {
            setElText("resLACoef", ev.laCoef.toFixed(1));
            if (badgeLA) {
                badgeLA.className = "badge-container";
                if (ev.laCoef > 40) {
                    badgeLA.innerText = "🚨 Árido no apto para hormigón estructural ordinario";
                    badgeLA.classList.add("badge-danger");
                } else if (ev.laCoef > 25) {
                    badgeLA.innerText = "⚠️ No apto para hormigones de alta resistencia";
                    badgeLA.classList.add("badge-warning");
                } else {
                    badgeLA.innerText = "✔️ Apto";
                    badgeLA.classList.add("badge-success");
                }
            }
        }
    }

    // Módulo 4 Química: Finos y EA
    const finosType = document.getElementById("selectFinosAggregateType")?.value || "rodado";
    const badgeFinos = document.getElementById("badgeFinos");
    if (ev.finosPct === null) {
        setElText("resFinosPct", "—");
        setMutedBadge(badgeFinos);
    } else {
        setElText("resFinosPct", ev.finosPct.toFixed(2));
        if (badgeFinos) {
            badgeFinos.className = "badge-container";
            if (finosType === "rodado" && ev.finosPct > 6.0) {
                badgeFinos.innerText = "⚠️ Exceso de finos para árido rodado. Riesgo de alta demanda de agua";
                badgeFinos.classList.add("badge-warning");
            } else if (finosType === "machaqueo" && ev.finosPct > 16.0) {
                badgeFinos.innerText = "🚨 Supera el límite normativo absoluto para machaqueo";
                badgeFinos.classList.add("badge-danger");
            } else {
                badgeFinos.innerText = "✔️ Apto";
                badgeFinos.classList.add("badge-success");
            }
        }
    }
    updateFinosGranulometryCrossCheck(ev.finosPct, curData.sieves, std);

    const badgeEA = document.getElementById("badgeEA");
    if (ev.ea === null) {
        setElText("resEA", "—");
        setMutedBadge(badgeEA);
    } else {
        setElText("resEA", ev.ea.toFixed(1));
        if (badgeEA) {
            badgeEA.className = "badge-container";
            if (ev.ea < 70) {
                badgeEA.innerText = "🚨 Rechazado. Contaminación por arcillas incompatible con hormigón estructural";
                badgeEA.classList.add("badge-danger");
            } else if (ev.ea < 75) {
                badgeEA.innerText = "⚠️ Permitido únicamente en ambientes de exposición no agresiva";
                badgeEA.classList.add("badge-warning");
            } else {
                badgeEA.innerText = "✔️ Apto para cualquier clase de exposición";
                badgeEA.classList.add("badge-success");
            }
        }
    }

    // Módulo 7: Cloruros, Sulfatos, RAS y Piritas
    const structureType = document.getElementById("selectConcreteStructureType")?.value || "armado";
    const badgeChlorides = document.getElementById("badgeChlorides");
    if (ev.chlorides === null) {
        setMutedBadge(badgeChlorides);
    } else if (badgeChlorides) {
        badgeChlorides.className = "badge-container";
        let limit = 0.05;
        if (structureType === "masa") limit = 0.15;
        else if (structureType === "pretensado") limit = 0.03;

        if (ev.chlorides > limit) {
            badgeChlorides.innerText = "🚨 Exceso de Cloruros. Supera el límite normativo de " + limit + "%";
            badgeChlorides.classList.add("badge-danger");
        } else {
            badgeChlorides.innerText = "✔️ Cloruros dentro de límites de seguridad";
            badgeChlorides.classList.add("badge-success");
        }
    }

    const badgeSulfates = document.getElementById("badgeSulfates");
    if (ev.sulfates === null) {
        setMutedBadge(badgeSulfates);
    } else if (badgeSulfates) {
        badgeSulfates.className = "badge-container";
        if (ev.sulfates > 0.8) {
            badgeSulfates.innerText = "🚨 Riesgo de reacción expansiva interna destructiva (etringita)";
            badgeSulfates.classList.add("badge-danger");
        } else {
            badgeSulfates.innerText = "✔️ Sulfatos dentro de límites de seguridad";
            badgeSulfates.classList.add("badge-success");
        }
    }

    const badgeRAS = document.getElementById("badgeRAS");
    if (!ev.rasMineralogy) {
        setMutedBadge(badgeRAS);
    } else if (badgeRAS) {
        badgeRAS.className = "badge-container";
        if (ev.rasMineralogy === "opalo") {
            badgeRAS.innerText = "🚨 Árido potencialmente reactivo a corto plazo (RAS visible a partir de los 5 años)";
            badgeRAS.classList.add("badge-danger");
        } else if (ev.rasMineralogy === "deformado") {
            badgeRAS.innerText = "⚠️ Árido reactivo a largo plazo (RAS visible a partir de los 10 años)";
            badgeRAS.classList.add("badge-warning");
        } else if (ev.rasMineralogy === "dolomitico") {
            badgeRAS.innerText = "⚠️ Riesgo de reacción álcali-carbonato (Disgregación por desdolomitización)";
            badgeRAS.classList.add("badge-warning");
        } else {
            badgeRAS.innerText = "✔️ Árido químicamente estable";
            badgeRAS.classList.add("badge-success");
        }
    }

    const lblPiritasSO3Ref = document.getElementById("lblPiritasSO3Ref");
    if (lblPiritasSO3Ref) {
        lblPiritasSO3Ref.textContent = ev.sulfates !== null ? ev.sulfates.toFixed(2) : "—";
    }

    const badgeSulfuros = document.getElementById("badgeSulfuros");
    if (ev.deltaS === null) {
        setElText("resDeltaS", "—");
        setMutedBadge(badgeSulfuros);
    } else {
        setElText("resDeltaS", ev.deltaS.toFixed(2));
        if (badgeSulfuros) {
            badgeSulfuros.className = "badge-container";
            if (ev.deltaS > 0.25) {
                badgeSulfuros.innerText = "🚨 Riesgo crítico de fisuración por sulfuros oxidables (piritas)";
                badgeSulfuros.classList.add("badge-danger");
            } else {
                badgeSulfuros.innerText = "✔️ Sulfuros dentro de límites de seguridad";
                badgeSulfuros.classList.add("badge-success");
            }
        }
    }

    // ASESOR TÉCNICO DE MATERIALES (sin falsos estados para campos sin ensayar; construcción DOM segura sin innerHTML)
    const advisorContent = document.getElementById("labAATHAdvisorContent");
    if (advisorContent) {
        clearDomNode(advisorContent);
        const adviceItems = [];
        const pushAdv = (prefix, title, body) => adviceItems.push({ prefix, title, body });
        const aathType = document.getElementById("selectLabAggregateAATHType")?.value || "";
        const anyMeasured = [
            ev.rhoConj, ev.rhoRel, ev.humidity, ev.absCoef, ev.mf,
            ev.laCoef, ev.iLajas, ev.cf, ev.sandDurabilityLoss, ev.sandMortarRatio,
            ev.finosPct, ev.ea, ev.chlorides, ev.sulfates, ev.rasMineralogy, ev.deltaS
        ].some(v => v !== null && v !== undefined && v !== "");

        if (!anyMeasured) {
            advisorContent.appendChild(aridosEl("p", {
                style: { color: "var(--text-muted)", margin: "0" },
                text: "Cargá ensayos de este árido para recibir recomendaciones y alertas técnicas reales (los módulos vacíos no generan evaluaciones)."
            }));
        } else {
            if (activeLabAggregate === "arena") {
                if (aathType.startsWith("rodado")) {
                    pushAdv("💧 ", "Reología Natural:", ` Los áridos rodados (${aathType.replace("rodado_", "")}) tienen partículas de forma redondeada que minimizan la fricción interna de la mezcla, requiriendo menor volumen de pasta y agua de amasado.`);
                    if (ev.finosPct !== null && ev.finosPct > 6.0) {
                        pushAdv("⚠️ ", "Exceso de Finos en Arena Natural:", ` El contenido de finos del ${ev.finosPct.toFixed(1)}% supera el límite del 6.0% para arenas rodadas. Esto incrementará la demanda de agua de diseño.`);
                    }
                    if (aathType === "rodado_mar" && ev.chlorides !== null) {
                        const clLim = (structureType === "pretensado" ? "0.03" : structureType === "armado" ? "0.05" : "0.15");
                        pushAdv("🌊 ", "Lavado por Cloruros:", ` El árido de mar requiere lavado obligatorio. Verificá que Cl⁻ (${ev.chlorides.toFixed(2)}%) no supere el límite (${clLim}%).`);
                    }
                } else if (aathType.startsWith("triturado")) {
                    pushAdv("📐 ", "Efecto Camisa y Filler de Trituración:", " Los áridos de machaqueo pueden presentar película adherida de polvo ('efecto camisa') que exige control de limpieza; si son limpios, los finos inertes actúan como filler lubricante.");
                    if (ev.finosPct !== null) {
                        if (ev.finosPct >= 6.0 && ev.finosPct <= 16.0) {
                            pushAdv("✨ ", "Efecto Filler Óptimo:", ` El contenido de finos (${ev.finosPct.toFixed(1)}%) está en el rango 6.0%–16.0%, mejorando cohesión y docilidad.`);
                        } else if (ev.finosPct > 16.0) {
                            pushAdv("🚨 ", "Exceso de Polvo en Machaqueo:", ` El contenido de finos es ${ev.finosPct.toFixed(1)}% (Límite: 16.0%). Aumenta la demanda de agua y la retracción.`);
                        }
                    }
                } else if (aathType === "especial_reciclado") {
                    const absMsg = ev.absCoef !== null ? ` Presenta una absorción de ${ev.absCoef.toFixed(2)}% (límite 7.0%).` : "";
                    pushAdv("♻️ ", "Arena Reciclada (RCD):", `${absMsg} Se sugiere limitar el reemplazo a un máximo del 20% para evitar pérdida brusca de asentamiento.`);
                }

                if (ev.ea !== null && ev.ea < 70) {
                    pushAdv("🚨 ", "Contaminación Arcillosa:", ` Equivalente de Arena (${ev.ea.toFixed(1)}%) menor a 70%. Se recomienda lavado urgente.`);
                } else if (ev.ea !== null && ev.ea < 75) {
                    pushAdv("⚠️ ", "Equivalente de Arena Intermedio (70%–75%):", ` EA = ${ev.ea.toFixed(1)}%: permitido únicamente en exposición no agresiva.`);
                }
                if (ev.sandDurabilityLoss !== null && ev.sandDurabilityLoss > 10.0) {
                    pushAdv("❄️ ", "Riesgo de Intemperismo:", ` La pérdida por durabilidad es del ${ev.sandDurabilityLoss.toFixed(1)}% (Límite IRAM 1525: 10%).`);
                }
                if (ev.sandMortarRatio !== null && ev.sandMortarRatio < 95.0) {
                    pushAdv("🧱 ", "Bajo Desempeño del Mortero:", ` La relación de resistencia del mortero de ${ev.sandMortarRatio.toFixed(1)}% (Límite: 95%) delata impurezas orgánicas o mecánicas.`);
                }
            } else {
                if (aathType.startsWith("triturado")) {
                    pushAdv("⛏️ ", "Fricción de Triturados y Efecto Camisa:", " El machaqueo grueso genera mayor fricción mecánica (+5–10% demanda de agua vs. rodado) y requiere verificar limpieza superficial contra 'efecto camisa'.");
                } else if (aathType.startsWith("rodado")) {
                    pushAdv("💧 ", "Fluidez por Forma:", " El árido rodado grueso disminuye el volumen de vacíos y reduce la fricción, permitiendo bajar el agua de diseño.");
                } else if (aathType === "especial_reciclado") {
                    const absTxt = ev.absCoef !== null ? ` Con absorción de ${ev.absCoef.toFixed(2)}% (límite 7.0%),` : "";
                    pushAdv("♻️ ", "Grava Reciclada:", `${absTxt} limitar sustitución a <= 20% y pre-humedecer antes del mezclado.`);
                }

                if (ev.iLajas !== null && ev.iLajas > 35.0) {
                    pushAdv("🚨 ", "Lajas Excesivas:", ` El índice del ${ev.iLajas.toFixed(1)}% dificultará la docilidad y bombeabilidad del hormigón fresco.`);
                }
                if (ev.cf !== null && ev.cf < 0.15) {
                    pushAdv("⚠️ ", "Partículas Alargadas:", ` Coeficiente de forma inadecuado (${ev.cf.toFixed(3)}). Se aconseja aumentar plastificante en +0.15%.`);
                }
                if (ev.laCoef !== null && ev.laCoef > 40.0) {
                    pushAdv("🚨 ", "Debilidad Mecánica:", ` Desgaste Los Ángeles del ${ev.laCoef.toFixed(1)}% supera el 40%. Inadecuado para hormigón estructural ordinario.`);
                } else if (ev.laCoef !== null && ev.laCoef > 25.0) {
                    pushAdv("⚠️ ", "Desgaste Los Ángeles (25%–40%):", ` LA = ${ev.laCoef.toFixed(1)}%: no apto para hormigones de alta resistencia o desgaste superficial severo.`);
                }
            }

            if (ev.chlorides !== null) {
                const cLim = structureType === "pretensado" ? 0.03 : (structureType === "masa" ? 0.15 : 0.05);
                if (ev.chlorides > cLim && aathType !== "rodado_mar") {
                    pushAdv("🚨 ", "Exceso de Cloruros:", ` Cl⁻ = ${ev.chlorides.toFixed(3)}% supera el límite de ${cLim}% para hormigón ${structureType}.`);
                }
            }
            if (ev.sulfates !== null && ev.sulfates > 0.8) {
                pushAdv("🚨 ", "Exceso de Sulfatos (SO₃ > 0.8%):", ` SO₃ = ${ev.sulfates.toFixed(2)}%: riesgo de formación expansiva de etringita.`);
            }
            if (ev.rasMineralogy && ev.rasMineralogy !== "sano") {
                pushAdv("⚠️ ", "Peligro RAS:", ` Mineralogía clasificada como '${ev.rasMineralogy}'. Se recomienda usar cementos puzolánicos (CPP o CPF).`);
            }
            if (ev.deltaS !== null && ev.deltaS > 0.25) {
                pushAdv("🚨 ", "Sulfuros Oxidables:", ` Presencia de piritas ΔS = ${ev.deltaS.toFixed(2)}% (> 0.25%). Riesgo de expansiones tardías y manchas.`);
            }

            if (adviceItems.length > 0) {
                advisorContent.appendChild(aridosEl("ul", {
                    style: { margin: "0", paddingLeft: "15px", display: "flex", flexDirection: "column", gap: "6px" }
                }, adviceItems.map(it => aridosEl("li", {}, [
                    it.prefix,
                    aridosEl("strong", { text: it.title }),
                    it.body
                ]))));
            } else {
                advisorContent.appendChild(aridosEl("p", {
                    style: { color: "var(--text-muted)", margin: "0" },
                    text: "✔️ Los ensayos informados hasta el momento no presentan alertas técnicas."
                }));
            }
        }
    }

    // Sync active aggregate sieve table in the Lab tab
    if (typeof renderLabActiveSieves === "function" && !isEditingLabSieves) {
        renderLabActiveSieves();
    }

    if (typeof isInitializingApp === "undefined" || !isInitializingApp) {
        saveAridosLabStateFromUI(activeLabAggregate);
        saveAridosLotToLocalStorage();
        updateActiveLotStatusBar();
    }
}

function updateAridosLabUI() {
    loadAridosLabStateToUI(activeLabAggregate);
    calculateAridosLab();
    if (typeof renderLabActiveSieves === "function") {
        renderLabActiveSieves();
    }
}

// Export function globally for simulation module and main script
window.calculateAndUpdate = calculateAndUpdate;
window.initAridosLab = initAridosLab;
window.calculateAridosLab = calculateAridosLab;
window.updateAridosLabUI = updateAridosLabUI;
window.syncLitersFromUI = syncLitersFromUI;
window.saveNewAggregateLot = saveNewAggregateLot;
window.updateExistingAggregateLot = updateExistingAggregateLot;
window.loadAggregateLotForEditing = loadAggregateLotForEditing;
window.toggleArchiveAggregateLot = toggleArchiveAggregateLot;
window.exportAggregateLotsJSON = exportAggregateLotsJSON;
window.buildAggregateLotsExportPayload = buildAggregateLotsExportPayload;
window.applySelectedMixLotsToCalculator = applySelectedMixLotsToCalculator;

// CONTROL DE CALIDAD Y REFORMULACIÓN (PASTÓN IDEAL)
function renderIterationHistoryTable() {
    const displayIter = document.getElementById("displayQualityIteration");
    if (displayIter) displayIter.textContent = String(currentMixIteration);

    const tbody = document.getElementById("qualityIterationsHistoryBody");
    if (!tbody) return;
    clearDomNode(tbody);

    if (mixIterationHistory.length === 0) {
        tbody.appendChild(aridosEl("tr", {}, [
            aridosEl("td", {
                colspan: "6",
                style: { color: "var(--text-muted)", fontStyle: "italic", padding: "10px", textAlign: "center" },
                text: "No se han realizado reformulaciones para este diseño."
            })
        ]));
        return;
    }

    mixIterationHistory.forEach(rec => {
        tbody.appendChild(aridosEl("tr", { style: { borderBottom: "1px solid var(--border-color)" } }, [
            aridosEl("td", {}, [aridosEl("strong", { text: `#${rec.iteration}` })]),
            aridosEl("td", { text: `${Number(rec.water).toFixed(1)} L` }),
            aridosEl("td", { text: `${Number(rec.cement).toFixed(0)} kg` }),
            aridosEl("td", { text: Number(rec.wc).toFixed(2) }),
            aridosEl("td", { text: `${Number(rec.slumpMeasured).toFixed(1)} / ${Number(rec.slumpTarget).toFixed(1)}` }),
            aridosEl("td", { text: `${Number(rec.strengthMeasured).toFixed(1)} / ${Number(rec.strengthTarget).toFixed(1)}` })
        ]));
    });
}

function reformulateMixForIdealPaston() {
    const inputSlump = document.getElementById("inputSlumpMeasured");
    const input7d = document.getElementById("inputQualityStrength7d");
    const input14d = document.getElementById("inputQualityStrength14d");
    const input28d = document.getElementById("inputQualityStrength28d");

    const slumpMeasured = parseOptionalNum(inputSlump?.value);
    const strength7d = parseOptionalNum(input7d?.value);
    const strength14d = parseOptionalNum(input14d?.value);
    let strength28d = parseOptionalNum(input28d?.value);

    if (slumpMeasured === null || slumpMeasured < 0) {
        showToast("Por favor, ingrese un valor válido para el Cono de Abrams medido.", "warning");
        return;
    }

    if (strength7d === null && strength14d === null && strength28d === null) {
        showToast("Por favor, ingrese al menos un valor de resistencia (7, 14 o 28 días).", "warning");
        return;
    }

    if (strength28d === null) {
        strength28d = strength14d !== null ? (strength14d / 0.88) : (strength7d / 0.70);
        if (input28d) input28d.value = strength28d.toFixed(1);
    }

    // 1. Obtener valores actuales desde el UI (con soporte coma decimal)
    const cement = parseNumInput(document.getElementById("inputCustomCement")?.value, 350);
    const wc = parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45);
    const slumpTarget = parseNumInput(document.getElementById("inputSlumpTarget")?.value, 10.0);
    const fce_target = parseNumInput(document.getElementById("inputTargetStrength")?.value, 21);
    const fcm_target = fce_target + 6.6;

    // 2. Algoritmo de Ajuste por Desviaciones (ACI 211.1 / CIRSOC 201)
    let deltaWater = 2.0 * (slumpTarget - slumpMeasured);
    deltaWater = Math.max(-25, Math.min(25, deltaWater));
    const currentWaterM3 = (lastDosificarResponse && lastDosificarResponse.waterTargetM3) ? lastDosificarResponse.waterTargetM3 : (cement * wc);
    const waterNew = currentWaterM3 + deltaWater;

    let deltaWC = -0.05 * (fcm_target - strength28d) / 10;
    deltaWC = Math.max(-0.10, Math.min(0.10, deltaWC));
    let wcNew = wc + deltaWC;

    const normEnvRheo = getActiveNormativeEnvelope();
    const maxAllowedWC = normEnvRheo.maxWC;
    wcNew = Math.max(0.30, Math.min(maxAllowedWC, wcNew));

    let cementNew = Math.round(waterNew / wcNew);
    const isPersonalizado = (document.getElementById("selectStructuralElement")?.value === "personalizado");
    const minCement = isPersonalizado ? 150 : ((normEnvRheo.norma === "CODE_21_UNE") ? Math.max(250, normEnvRheo.minCement) : ((fce_target < 10) ? 220 : Math.max(300, normEnvRheo.minCement)));
    cementNew = Math.max(minCement, cementNew);
    wcNew = waterNew / cementNew;

    // 3. Incrementar iteración y aplicar cambios
    currentMixIteration++;
    mixIterationHistory.push({
        iteration: currentMixIteration,
        water: waterNew,
        cement: cementNew,
        wc: wcNew,
        slumpMeasured: slumpMeasured,
        slumpTarget: slumpTarget,
        strengthMeasured: strength28d,
        strengthTarget: fcm_target
    });

    isManualCementOverride = true;
    document.getElementById("inputCustomCement").value = cementNew;
    document.getElementById("inputCustomWC").value = wcNew.toFixed(2);

    renderIterationHistoryTable();
    calculateAndUpdate();
    showToast(`Reformulación ejecutada con éxito. Iteración #${currentMixIteration} aplicada como diseño activo.`);
}

window.reformulateMixForIdealPaston = reformulateMixForIdealPaston;
window.renderIterationHistoryTable = renderIterationHistoryTable;

let lastRheologyCorrection = null;
let lastDosificarResponse = null;

async function callProduccionEndpoint(apiMethodName, fallbackPath, payload) {
    if (window.ProduccionApi && typeof window.ProduccionApi[apiMethodName] === "function") {
        return await window.ProduccionApi[apiMethodName](payload);
    }
    const res = await fetch(fallbackPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || !body.ok) {
        return {
            ok: false,
            data: null,
            errors: body?.errors || [body?.detail || `Error HTTP ${res.status}`],
            warnings: body?.warnings || []
        };
    }
    return {
        ok: true,
        data: body.data,
        errors: [],
        warnings: body.warnings || []
    };
}

async function runRheologyAdjustment() {
    const sTargetCm = parseNumInput(document.getElementById("inputSlumpTarget")?.value, 10.0);
    const sTarget = sTargetCm * 10.0;
    const s1Cm = parseNumInput(document.getElementById("inputSlumpMeasured")?.value, 8.0);
    const s1 = s1Cm * 10.0;
    const t1 = Math.max(0.0, parseNumInput(document.getElementById("inputTimeElapsed")?.value, 15.0));
    const tc = parseNumInput(document.getElementById("inputTempConcrete")?.value, 22.0);
    const densityReal = parseOptionalNum(document.getElementById("inputDensityReal")?.value);

    const inputCustomCement = Math.max(1.0, parseNumInput(document.getElementById("inputCustomCement")?.value, 350.0));
    const inputCustomWC = Math.max(0.05, parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45));
    const airPct = Math.max(0.0, Math.min(24.5, parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5)));

    const cementBaseM3 = (lastDosificarResponse && lastDosificarResponse.cementBaseM3) ? lastDosificarResponse.cementBaseM3 : inputCustomCement;
    const waterTargetM3 = (lastDosificarResponse && lastDosificarResponse.waterTargetM3) ? lastDosificarResponse.waterTargetM3 : (cementBaseM3 * inputCustomWC);

    const batchVol = Math.max(1.0, parseNumInput(document.getElementById("inputBatchVolume")?.value, 80.0));
    const volM3 = (lastDosificarResponse && lastDosificarResponse.batchVolumeM3 > 0)
        ? lastDosificarResponse.batchVolumeM3
        : (batchVol / 1000.0);
    const pilotVolumeL = Math.max(5.0, parseNumInput(document.getElementById("inputPilotBatchVolumeL")?.value, 80.0));

    const sandDryWeight = lastDosificarResponse ? (lastDosificarResponse.sandDryWeight / volM3) : 850.0;
    const gravillaDryWeight = lastDosificarResponse ? (lastDosificarResponse.gravillaDryWeight / volM3) : 350.0;
    const gravaDryWeight = lastDosificarResponse ? (lastDosificarResponse.gravaDryWeight / volM3) : 650.0;
    const grava2DryWeight = (lastDosificarResponse && lastDosificarResponse.grava2DryWeight) ? (lastDosificarResponse.grava2DryWeight / volM3) : 0.0;

    const corrPayload = {
        sTarget,
        s1,
        t1,
        tc,
        densityReal,
        cementBaseM3,
        sandDryWeight,
        gravillaDryWeight,
        gravaDryWeight,
        grava2DryWeight,
        waterTargetM3,
        wcMax: inputCustomWC,
        pilotVolumeL,
        k20: 0.01,
        ksp: 500.0,
        airPct
    };

    const simPayload = {
        sTarget,
        tempAmbient: typeof currentClimateTemp !== "undefined" ? currentClimateTemp : 25.0,
        tempWater: 15.0,
        rh: 50.0,
        wind: 10.0,
        k20: 0.01,
        tc,
        densityReal,
        cementBaseM3,
        sandDryWeight,
        gravillaDryWeight,
        gravaDryWeight,
        grava2DryWeight,
        waterTargetM3
    };

    try {
        const resultCard = document.getElementById("rheologyResultCard");
        const statusEl = document.getElementById("rheologyStatus");
        const corrInfoEl = document.getElementById("rheologyCorrectionInfo");
        const timelineBody = document.getElementById("rheologyTimelineBody");
        if (resultCard) resultCard.style.display = "block";
        if (statusEl) {
            clearDomNode(statusEl);
            statusEl.appendChild(aridosEl("span", { style: { color: "var(--text-muted)" }, text: "⏳ Calculando ajuste reológico en servidor..." }));
        }

        const corrResp = await callProduccionEndpoint("corregirReologia", "/api/produccion/reologia/corregir", corrPayload);
        if (!corrResp.ok || !corrResp.data) {
            const errMsg = (corrResp.errors && corrResp.errors[0]) || "Error en /api/produccion/reologia/corregir";
            if (statusEl) {
                clearDomNode(statusEl);
                statusEl.appendChild(aridosEl("span", { style: { color: "var(--error)" }, text: `❌ ${errMsg}` }));
            }
            showToast(errMsg, "error");
            return;
        }
        const corrData = corrResp.data;
        lastRheologyCorrection = corrData;

        const simResp = await callProduccionEndpoint("simularReologia", "/api/produccion/reologia/simular", simPayload);
        if (!simResp.ok || !simResp.data) {
            const errMsg = (simResp.errors && simResp.errors[0]) || "Error en /api/produccion/reologia/simular";
            showToast(errMsg, "error");
            return;
        }
        const simData = simResp.data;

        if (statusEl) clearDomNode(statusEl);
        if (corrInfoEl) clearDomNode(corrInfoEl);

        if (corrData.validated) {
            if (statusEl) {
                statusEl.append(
                    aridosEl("span", { style: { color: "#34d399" }, text: "✅ MEZCLA VALIDADA" }),
                    " (Asentamiento dentro de la tolerancia de ±10 mm respecto al objetivo)."
                );
            }
            if (corrInfoEl) {
                corrInfoEl.appendChild(aridosEl("div", {
                    text: "No se requieren correcciones en el pastón. La reología del diseño es estable."
                }));
            }
            const btnVal = document.getElementById("btnValidarMezcla");
            if (btnVal) btnVal.style.display = "none";
        } else {
            if (statusEl) {
                statusEl.appendChild(aridosEl("span", { style: { color: "#f59e0b" }, text: "⚠️ SE REQUIERE CORRECCIÓN" }));
            }
            const btnVal = document.getElementById("btnValidarMezcla");
            if (btnVal) btnVal.style.display = "inline-block";

            const corr = corrData.correction || {};
            if (corrInfoEl) {
                if (corr.type === "dry") {
                    corrInfoEl.appendChild(aridosEl("div", { style: { marginBottom: "8px" } }, [
                        aridosEl("strong", { text: `La mezcla está muy seca (Asentamiento fresco proyectado: ${Number(corrData.slumpFresco).toFixed(0)} mm) — Pastón de ${pilotVolumeL.toFixed(0)} L:` })
                    ]));
                    corrInfoEl.appendChild(aridosEl("div", {
                        style: { backgroundColor: "rgba(59, 130, 246, 0.05)", padding: "8px", borderRadius: "4px", borderLeft: "3px solid #3b82f6", marginBottom: "6px" }
                    }, [
                        aridosEl("strong", { text: "Opción 1 (Recomendada):" }),
                        " Adicionar ",
                        aridosEl("strong", { text: `${Number(corr.optionSP?.aditivoDoseGrams ?? 0).toFixed(1)} g` }),
                        " de aditivo Superplastificante (mantiene la relación a/c)."
                    ]));
                    corrInfoEl.appendChild(aridosEl("div", {
                        style: { backgroundColor: "rgba(245, 158, 11, 0.05)", padding: "8px", borderRadius: "4px", borderLeft: "3px solid var(--warning)" }
                    }, [
                        aridosEl("strong", { text: "Opción 2:" }),
                        " Adicionar ",
                        aridosEl("strong", { text: `${Number(corr.optionWater?.waterLiters ?? 0).toFixed(2)} L` }),
                        " de agua de amasado y ",
                        aridosEl("strong", { text: `${Number(corr.optionWater?.cementKg ?? 0).toFixed(2)} kg` }),
                        " de cemento compensatorio para proteger la resistencia."
                    ]));
                } else {
                    corrInfoEl.appendChild(aridosEl("div", { style: { marginBottom: "8px" } }, [
                        aridosEl("strong", { text: `La mezcla está muy fluida (Asentamiento fresco proyectado: ${Number(corrData.slumpFresco).toFixed(0)} mm) — Pastón de ${pilotVolumeL.toFixed(0)} L:` })
                    ]));
                    corrInfoEl.appendChild(aridosEl("div", {
                        style: { backgroundColor: "rgba(239, 68, 68, 0.05)", padding: "8px", borderRadius: "4px", borderLeft: "3px solid var(--error)" }
                    }, [
                        "Adicionar ",
                        aridosEl("strong", { text: `${Number(corr.solidsKg ?? 0).toFixed(2)} kg de Sólidos de Ajuste` }),
                        " compuestos por:",
                        aridosEl("br"),
                        "• 🧱 Cemento: ",
                        aridosEl("strong", { text: `${Number(corr.cementAdditionKg ?? 0).toFixed(2)} kg` }),
                        aridosEl("br"),
                        "• 🏖️ Arena: ",
                        aridosEl("strong", { text: `${Number(corr.sandAdditionKg ?? 0).toFixed(2)} kg` })
                    ]));
                }
            }
        }

        if (corrInfoEl) {
            if (corrData.rendimientoRelativo !== undefined || corrData.aireGravimetricoPct !== undefined) {
                corrInfoEl.appendChild(aridosEl("div", {
                    style: { marginTop: "8px", fontSize: "0.75rem", color: "var(--text-muted)" },
                    text: `Rendimiento relativo (Ry): ${Number(corrData.rendimientoRelativo ?? 1).toFixed(4)} | Aire gravimétrico (IRAM 1562): ${Number(corrData.aireGravimetricoPct ?? 0).toFixed(2)}%`
                }));
            }
            const combinedWarnings = [...(corrResp.warnings || []), ...(simResp.warnings || [])];
            combinedWarnings.forEach(w => {
                corrInfoEl.appendChild(aridosEl("div", {
                    className: "alert-card alert-warning",
                    style: { marginTop: "6px", fontSize: "0.75rem" },
                    text: `⚠️ ${w}`
                }));
            });
        }

        if (timelineBody) {
            clearDomNode(timelineBody);
            (simData.timeline || []).forEach(row => {
                const slumpColor = row.slump < sTarget - 15 ? "var(--warning)" : "var(--text)";
                timelineBody.appendChild(aridosEl("tr", {}, [
                    aridosEl("td", { text: `${row.time} min` }),
                    aridosEl("td", { text: `${Number(row.eqAge).toFixed(1)} min` }),
                    aridosEl("td", { text: `${Number(row.yieldStress).toFixed(1)} Pa` }),
                    aridosEl("td", {}, [
                        aridosEl("strong", { style: { color: slumpColor }, text: `${Number(row.slump).toFixed(0)} mm` })
                    ])
                ]));
            });
        }
    } catch (err) {
        console.error("Error al calcular reologia:", err);
        showToast("Ocurrió un error al procesar el ajuste reológico: " + (err?.message || "desconocido"), "error");
    }
}

async function validateAndRescaleFormula() {
    if (!lastRheologyCorrection) {
        showToast("Primero calculá el ajuste reológico en laboratorio.", "warning");
        return;
    }

    const corr = lastRheologyCorrection.correction || {};
    let deltaW = 0.0;
    let deltaC = 0.0;
    let deltaSand = 0.0;

    const executeRescale = async (dW, dC, dS) => {
        const inputCustomCement = Math.max(1.0, parseNumInput(document.getElementById("inputCustomCement")?.value, 350.0));
        const inputCustomWC = Math.max(0.05, parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45));
        const activeCementM3 = (lastDosificarResponse && lastDosificarResponse.cementBaseM3) ? lastDosificarResponse.cementBaseM3 : inputCustomCement;
        const activeWaterM3 = (lastDosificarResponse && lastDosificarResponse.waterTargetM3) ? lastDosificarResponse.waterTargetM3 : (activeCementM3 * inputCustomWC);

        const batchVol = Math.max(1.0, parseNumInput(document.getElementById("inputBatchVolume")?.value, 80.0));
        const volM3 = (lastDosificarResponse && lastDosificarResponse.batchVolumeM3 > 0)
            ? lastDosificarResponse.batchVolumeM3
            : (batchVol / 1000.0);
        const pilotVolumeL = Math.max(5.0, parseNumInput(document.getElementById("inputPilotBatchVolumeL")?.value, 80.0));
        const airPct = Math.max(0.0, Math.min(24.5, parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5)));
        const densityReal = parseOptionalNum(document.getElementById("inputDensityReal")?.value);

        const payload = {
            cementBaseM3: activeCementM3,
            sandDryWeight: lastDosificarResponse ? (lastDosificarResponse.sandDryWeight / volM3) : 850.0,
            gravillaDryWeight: lastDosificarResponse ? (lastDosificarResponse.gravillaDryWeight / volM3) : 350.0,
            gravaDryWeight: lastDosificarResponse ? (lastDosificarResponse.gravaDryWeight / volM3) : 650.0,
            grava2DryWeight: (lastDosificarResponse && lastDosificarResponse.grava2DryWeight) ? (lastDosificarResponse.grava2DryWeight / volM3) : 0.0,
            waterTargetM3: activeWaterM3,
            deltaW: Math.max(0.0, dW),
            deltaC: Math.max(0.0, dC),
            deltaSand: Math.max(0.0, dS),
            pilotVolumeL,
            densityReal,
            airPct
        };

        try {
            const resp = await callProduccionEndpoint("recalcularReologia", "/api/produccion/reologia/recalcular", payload);
            if (!resp.ok || !resp.data) {
                throw new Error((resp.errors && resp.errors[0]) || "Error en /api/produccion/reologia/recalcular");
            }
            const data = resp.data;
            if (!data.cementBaseM3 || data.cementBaseM3 <= 0) {
                throw new Error("Cemento base re-escalado inválido.");
            }
            isManualCementOverride = true;
            document.getElementById("inputCustomCement").value = Math.round(data.cementBaseM3);
            const newWC = data.waterTargetM3 / data.cementBaseM3;
            document.getElementById("inputCustomWC").value = newWC.toFixed(2);

            calculateAndUpdate();

            if (window.ProduccionHistoryStore && typeof window.ProduccionHistoryStore.saveProduccionRecordAsync === "function") {
                const mixName = document.getElementById("activeMixNameDisplay")?.textContent?.trim() || "";
                window.ProduccionHistoryStore.saveProduccionRecordAsync({
                    tipo_ensayo: "ajuste_reologico",
                    estado: "validado",
                    pour_date: new Date().toISOString().slice(0, 10),
                    mix_name: mixName,
                    concrete_class: `H-${document.getElementById("inputTargetStrength")?.value || "21"}`,
                    inputs: payload,
                    resultados: data,
                    warnings: resp.warnings || []
                }, { proyecto: mixName || "Obra Personal" }).catch(() => {});
            }

            showToast(`Mezcla validada y re-escalada a 1 m³ (Ry=${Number(data.rendimientoRelativo ?? 1).toFixed(3)}). Cemento: ${Math.round(data.cementBaseM3)} kg/m³, a/c: ${newWC.toFixed(2)}, Vol.: ${Number(data.realVolumeProducedL).toFixed(1)} L.`);
        } catch (err) {
            console.error("Error al re-escalar formula:", err);
            showToast("Error al validar y re-escalar: " + (err?.message || "desconocido"), "error");
        }
    };

    if (corr.type === "dry") {
        showChoiceModal(
            "Ajuste Reológico: Mezcla Seca",
            "¿Qué corrección aplicaste en la obra?\n\n• Opción 1: Adición de aditivo superplasticizante (SP) sin modificar la receta base.\n• Opción 2: Adición de agua + cemento manteniendo la relación a/c.",
            "Opción 1 (Aditivo)",
            "Opción 2 (Agua + Cto)",
            (choice) => {
                if (choice) {
                    deltaW = corr.optionWater?.waterLiters || 0.0;
                    deltaC = corr.optionWater?.cementKg || 0.0;
                    executeRescale(deltaW, deltaC, deltaSand);
                } else {
                    showToast("Mezcla validada con adición de aditivo. No se modifica la receta base.", "info");
                }
            }
        );
    } else {
        if (corr.type === "wet") {
            deltaC = corr.cementAdditionKg || 0.0;
            deltaSand = corr.sandAdditionKg || 0.0;
        }
        executeRescale(deltaW, deltaC, deltaSand);
    }
}

window.runRheologyAdjustment = runRheologyAdjustment;
window.validateAndRescaleFormula = validateAndRescaleFormula;

// Puente desacoplado entre Pestaña 3 (Hormigón) y Pestaña 5 (Optimización y Carbono)
window.__activeParetoScmContext = window.__activeParetoScmContext || null;
window.__suppressAutoCarbonHook = false;

window.getHormigonActiveMixSnapshot = function() {
    const resp = (typeof lastDosificarResponse !== "undefined" && lastDosificarResponse) ? lastDosificarResponse : null;
    const scm = (window.__activeParetoScmContext && typeof window.__activeParetoScmContext === "object")
        ? window.__activeParetoScmContext
        : null;
    const cementCat = document.getElementById("selectCementCategory")?.value || "CPC40";
    const iramCode = document.getElementById("selectIramCementCarbon")?.value || (cementCat === "LC3" ? "LC3" : (cementCat === "CPN50" ? "CPN" : "CPC"));
    const factorCustomRaw = parseOptionalNum(document.getElementById("inputCustomCementCo2Factor")?.value);
    const transportProfile = document.getElementById("selectCarbonTransportProfile")?.value || "medio";
    const norma = document.getElementById("selectNorma")?.value || "CIRSOC_201";
    const env = typeof getActiveNormativeEnvelope === "function" ? getActiveNormativeEnvelope() : { clases: ["A1"] };
    const volM3 = (resp && resp.batchVolumeM3 > 0) ? resp.batchVolumeM3 : 1.0;

    const cementBase = resp ? Number(resp.cementBaseM3 || 0) : parseNumInput(document.getElementById("inputCustomCement")?.value, 350);
    const waterM3 = resp ? Number(resp.waterTargetM3 || 0) : (cementBase * parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45));
    const sandM3 = resp ? (Number.isFinite(Number(resp.sandDryM3)) ? Number(resp.sandDryM3) : Number(resp.sandDryWeight || 0) / volM3) : 0;
    const coarseM3 = resp ? (Number.isFinite(Number(resp.coarseDryTotalM3)) ? Number(resp.coarseDryTotalM3) : (Number(resp.gravillaDryWeight || 0) + Number(resp.gravaDryWeight || 0) + Number(resp.grava2DryWeight || 0)) / volM3) : 0;
    const spM3 = resp ? (Number.isFinite(Number(resp.superplasticizerKgM3)) ? Number(resp.superplasticizerKgM3) : 0) : 0;

    return {
        ready: Boolean(resp && Number(resp.cementBaseM3) > 0),
        cemento_kg: scm && Number(scm.cemento_kg) > 0 ? Number(scm.cemento_kg) : cementBase,
        escoria_kg: scm ? Number(scm.escoria_kg || 0) : 0,
        ceniza_kg: scm ? Number(scm.ceniza_kg || 0) : 0,
        agua_kg: waterM3,
        agregado_fino_kg: sandM3,
        agregado_grueso_kg: coarseM3,
        superplastificante_kg: scm && Number(scm.superplastificante_kg) > 0 ? Number(scm.superplastificante_kg) : spM3,
        resistencia_fc_mpa: Number(resp?.resistenciaTeorica?.fcMpa || parseNumInput(document.getElementById("inputTargetStrength")?.value, 21)),
        resistencia_fcm_mpa: Number(resp?.resistenciaTeorica?.fcmMpa || 27.6),
        aire_pct: parseNumInput(document.getElementById("inputAirPercentage")?.value, 1.5),
        wc: Number(resp?.effectiveWC || parseNumInput(document.getElementById("inputCustomWC")?.value, 0.45)),
        norma,
        clases_exposicion: Array.isArray(env?.clases) ? env.clases : [],
        cement_category: cementCat,
        tipo_cemento_iram: iramCode,
        factor_custom: factorCustomRaw,
        perfil_transporte: transportProfile,
        pareto_scm_activo: scm
    };
};

window.clearActiveParetoScmContext = function() {
    window.__activeParetoScmContext = null;
    if (window.HormigonCarbonCard && typeof window.HormigonCarbonCard.refresh === "function") {
        window.HormigonCarbonCard.refresh({ immediate: true });
    }
};

window.applyOptimizedMixToHormigon = async function(candidate, meta = {}) {
    if (!candidate || typeof candidate !== "object") return false;
    window.__suppressAutoCarbonHook = true;
    try {
        const elCat = document.getElementById("selectCementCategory");
        if (elCat && meta.cement_category) {
            elCat.value = meta.cement_category;
        }
        const elIram = document.getElementById("selectIramCementCarbon");
        if (elIram && meta.tipo_cemento) {
            elIram.value = meta.tipo_cemento;
        }
        const wrapCustom = document.getElementById("wrapCustomCementCo2Factor");
        const elFactorCustom = document.getElementById("inputCustomCementCo2Factor");
        if (meta.tipo_cemento === "CUSTOM") {
            if (wrapCustom) wrapCustom.style.display = "block";
            if (elFactorCustom && meta.factor_custom) elFactorCustom.value = String(meta.factor_custom);
        } else if (wrapCustom) {
            wrapCustom.style.display = "none";
        }
        const elTransp = document.getElementById("selectCarbonTransportProfile");
        if (elTransp && meta.perfil_transporte) {
            elTransp.value = meta.perfil_transporte;
        }
        const elAir = document.getElementById("inputAirPercentage");
        if (elAir && Number.isFinite(Number(candidate.aire_pct))) {
            elAir.value = Number(candidate.aire_pct).toFixed(1);
        }

        const escoria = Number(candidate.escoria_kg || 0);
        const ceniza = Number(candidate.ceniza_kg || 0);
        window.__activeParetoScmContext = (escoria > 0 || ceniza > 0)
            ? {
                cemento_kg: Number(candidate.cemento_kg || 0),
                escoria_kg: escoria,
                ceniza_kg: ceniza,
                superplastificante_kg: Number(candidate.superplastificante_kg || 0),
                estrategia: String(candidate.estrategia || "Con adiciones")
            }
            : null;

        isManualCementOverride = true;
        lastStrengthGoverningReason = "";
        const elCement = document.getElementById("inputCustomCement");
        const elWC = document.getElementById("inputCustomWC");
        if (elCement) elCement.value = String(Math.round(Number(candidate.ligante_total_kg || candidate.cemento_kg || 350)));
        if (elWC) elWC.value = Number(candidate.wc || 0.45).toFixed(2);

        const tabHormigon = document.querySelector('.nav-tab[data-tab="laboratorio-hormigon"]');
        if (tabHormigon) tabHormigon.click();

        await calculateAndUpdate();
    } finally {
        window.__suppressAutoCarbonHook = false;
    }

    if (window.HormigonCarbonCard && typeof window.HormigonCarbonCard.refresh === "function") {
        await window.HormigonCarbonCard.refresh({ immediate: true });
    }
    showToast(`Mezcla "${candidate.estrategia || "Pareto"}" aplicada en Laboratorio de Hormigón y huella GWP actualizada.`, "success");
    return true;
};

function syncValidatedOptMixBarTab3(stagedArg = undefined) {
    const bar = document.getElementById("optimizedMixApplyBar");
    const lbl = document.getElementById("lblValidatedOptMixSummary");
    if (!bar || !lbl) return;
    const staged = stagedArg !== undefined
        ? stagedArg
        : (window.HormigonOptimizedMixBridge?.getValidatedOptimizedMix?.() || null);
    if (!staged || !staged.candidate) {
        bar.style.display = "none";
        return;
    }
    const c = staged.candidate;
    lbl.textContent = `Mezcla validada desde Optimización: ${c.estrategia || "Pareto"} · ${Math.round(c.ligante_total_kg || c.cemento_kg || 0)} kg/m³ · a/c ${Number(c.wc || 0).toFixed(2)} · ${Number(c.gwp_kg_co2_m3 || 0).toFixed(1)} kg CO₂/m³`;
    bar.style.display = "flex";
}

function initSymmetricOptMixBridgeUI() {
    const applyBtn = document.getElementById("btnApplyValidatedOptMixTab3");
    const dismissBtn = document.getElementById("btnDismissValidatedOptMixTab3");

    if (applyBtn && !applyBtn.dataset.boundOptBridge) {
        applyBtn.dataset.boundOptBridge = "1";
        applyBtn.addEventListener("click", async () => {
            const staged = window.HormigonOptimizedMixBridge?.getValidatedOptimizedMix?.();
            if (!staged || !staged.candidate) {
                showToast("No hay ninguna mezcla optimizada validada en Optimización y Carbono.", "warning");
                return;
            }
            await window.applyOptimizedMixToHormigon(staged.candidate, staged.meta || {});
        });
    }
    if (dismissBtn && !dismissBtn.dataset.boundOptBridge) {
        dismissBtn.dataset.boundOptBridge = "1";
        dismissBtn.addEventListener("click", () => {
            window.HormigonOptimizedMixBridge?.clearValidatedOptimizedMix?.();
        });
    }
    window.addEventListener("hormigonia:optimized-mix-validated", (ev) => {
        syncValidatedOptMixBarTab3(ev?.detail ?? null);
    });
    syncValidatedOptMixBarTab3();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSymmetricOptMixBridgeUI);
} else {
    initSymmetricOptMixBridgeUI();
}

window.aridosLabData = aridosLabData;
window.renderLabActiveSieves = renderLabActiveSieves;
