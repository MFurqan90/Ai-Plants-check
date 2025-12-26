
        // API Key - Yahan apni API key daalein
        const apiKey = "AIzaSyDOAxc4DNSK37XX77f4F9FT421oKWKVYro"; // IMPORTANT: Paste your Google AI Studio API Key here

        // DOM Elements
        const fileInput = document.getElementById('fileInput');
        const previewImg = document.getElementById('previewImg');
        const imagePreview = document.getElementById('imagePreview');
        const analyzeBtn = document.getElementById('analyzeBtn');
        const loading = document.getElementById('loading');
        const result = document.getElementById('result');
        const errorText = document.getElementById('errorText');
        
        // Result wrappers and text elements
        const plantNameWrapper = document.getElementById('plantNameWrapper');
        const plantName = document.getElementById('plantName');
        const benefitsWrapper = document.getElementById('benefitsWrapper');
        const plantBenefits = document.getElementById('plantBenefits');
        const diseaseWrapper = document.getElementById('diseaseWrapper');
        const diseaseName = document.getElementById('diseaseName');
        const remedyWrapper = document.getElementById('remedyWrapper');
        const remedyText = document.getElementById('remedyText');
        
        // Gemini Feature Elements
        const geminiFeature = document.getElementById('geminiFeature');
        const careGuideBtn = document.getElementById('careGuideBtn');
        const careGuideLoading = document.getElementById('careGuideLoading');
        const careGuideWrapper = document.getElementById('careGuideWrapper');
        const careGuideText = document.getElementById('careGuideText');
        
        // Camera Elements
        const cameraBtn = document.getElementById('cameraBtn');
        const cameraModal = document.getElementById('cameraModal');
        const videoFeed = document.getElementById('videoFeed');
        const captureBtn = document.getElementById('captureBtn');
        const closeCameraBtn = document.getElementById('closeCameraBtn');
        const canvas = document.getElementById('canvas');

        // Language Elements
        const languageSelector = document.getElementById('languageSelector');

        // State Variables
        let originalAnalysisData = {};
        let currentCareGuide = "";
        let stream;

        // --- EVENT LISTENERS ---
        fileInput.addEventListener('change', handleFileSelect);
        analyzeBtn.addEventListener('click', analyzeImage);
        careGuideBtn.addEventListener('click', getCareGuide);
        cameraBtn.addEventListener('click', openCamera);
        closeCameraBtn.addEventListener('click', closeCamera);
        captureBtn.addEventListener('click', captureImage);
        languageSelector.addEventListener('change', translateResults);
        
        // --- CORE FUNCTIONS ---

        function handleFileSelect(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => displayImage(e.target.result, file.type);
                reader.readAsDataURL(file);
            }
        }

        function displayImage(base64Image, mimeType) {
            previewImg.src = base64Image;
            previewImg.dataset.mimeType = mimeType;
            imagePreview.classList.remove('hidden');
            analyzeBtn.disabled = false;
            result.classList.add('hidden');
            geminiFeature.classList.add('hidden');
        }

        async function analyzeImage() {
            if (!apiKey) {
                errorText.textContent = 'API Key nahi daali gayi hai. Kripya code mein apni API key daalein.';
                result.classList.remove('hidden');
                return;
            }
             if (!previewImg.src || previewImg.src === window.location.href) {
                errorText.textContent = 'Kripya pehle ek image upload karein ya camera se photo lein.';
                result.classList.remove('hidden');
                return;
            }
            
            resetUI();
            loading.classList.remove('hidden');

            try {
                const prompt = `Identify the plant from the provided image of a leaf. Also, detect if it has any disease. Respond ONLY with a JSON object in the format: {"plant_name": "Common Plant Name", "benefits": "A short paragraph about the plant's benefits.", "disease": "Detected disease name or 'Healthy'", "remedy": "Suggested remedy for the disease, or a tip for healthy plants."}. If you cannot identify the plant, respond with {"error": "Could not identify the plant."}.`;
                const payload = {
                    contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: previewImg.dataset.mimeType, data: previewImg.src.split(',')[1] } }] }],
                    generationConfig: { responseMimeType: "application/json" }
                };
                
                const data = await callGeminiAPI(payload);
                originalAnalysisData = JSON.parse(data.replace(/^```json\n?/, '').replace(/```$/, ''));
                
                if (originalAnalysisData.error) {
                    throw new Error(originalAnalysisData.error);
                }
                
                updateResultUI(originalAnalysisData);

            } catch (error) {
                console.error("Error during analysis:", error);
                errorText.textContent = `Analysis ke dauraan ek error aayi: ${error.message}`;
            } finally {
                loading.classList.add('hidden');
                result.classList.remove('hidden');
                analyzeBtn.disabled = false;
            }
        }

        // --- CAMERA FUNCTIONS ---

        async function openCamera() {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                videoFeed.srcObject = stream;
                cameraModal.classList.remove('hidden');
                cameraModal.classList.add('flex');
            } catch (err) {
                console.error("Camera error:", err);
                errorText.textContent = 'Camera access was denied or is not available. Kripya permission check karein.';
                result.classList.remove('hidden');
            }
        }

        function closeCamera() {
            stream?.getTracks().forEach(track => track.stop());
            cameraModal.classList.add('hidden');
            cameraModal.classList.remove('flex');
        }
        
        function captureImage() {
            canvas.width = videoFeed.videoWidth;
            canvas.height = videoFeed.videoHeight;
            const context = canvas.getContext('2d');
            context.scale(-1, 1); // Flip horizontally
            context.drawImage(videoFeed, -canvas.width, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg');
            displayImage(dataUrl, 'image/jpeg');
            closeCamera();
        }

        // --- TRANSLATION & NEW FEATURES ---

        async function getCareGuide() {
            careGuideBtn.disabled = true;
            careGuideLoading.classList.remove('hidden');
            careGuideWrapper.classList.add('hidden');
            
            try {
                const lang = languageSelector.value;
                const { plant_name, disease } = originalAnalysisData;
                const prompt = `Act as an expert botanist. Create a detailed, easy-to-understand care guide in ${lang} for a "${plant_name}". The plant is currently suffering from "${disease}". The guide should be in a friendly tone and include sections like Watering, Sunlight, Soil, Fertilizer, Disease Management, and Prevention Tips.`;
                
                const data = await callGeminiAPI({ contents: [{ parts: [{ text: prompt }] }] });
                currentCareGuide = data;
                careGuideText.textContent = currentCareGuide;
                careGuideWrapper.classList.remove('hidden');
            } catch (error) {
                console.error("Error fetching care guide:", error);
                careGuideText.textContent = 'Guide prapt karne mein error aayi.';
                careGuideWrapper.classList.remove('hidden');
            } finally {
                careGuideLoading.classList.add('hidden');
                careGuideBtn.disabled = false;
            }
        }

        async function translateResults() {
            if (!originalAnalysisData.plant_name) return;
            const targetLang = languageSelector.value;
            loading.classList.remove('hidden');
            result.classList.add('hidden');

            try {
                // Translate dynamic content
                const prompt = `Translate the following JSON object's string values into ${targetLang}. Keep the JSON structure and keys the same. Original JSON: ${JSON.stringify(originalAnalysisData)}`;
                const translationData = await callGeminiAPI({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } });
                const translatedJson = JSON.parse(translationData.replace(/^```json\n?/, '').replace(/```$/, ''));
                updateResultUI(translatedJson);

                // Re-fetch care guide if it was already generated
                if (currentCareGuide) {
                    await getCareGuide();
                }

            } catch(error) {
                console.error("Translation Error:", error);
                errorText.textContent = "Translation failed. Reverting to English.";
                result.classList.remove('hidden');
                updateResultUI(originalAnalysisData); // Revert to original on failure
            } finally {
                 loading.classList.add('hidden');
                 result.classList.remove('hidden');
            }
        }
        
        // --- HELPER & UI FUNCTIONS ---

        async function callGeminiAPI(payload, retries = 3, delay = 1000) {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
            for (let i = 0; i < retries; i++) {
                try {
                    const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                    if (!response.ok) throw new Error(`API Error: ${response.status}`);
                    const data = await response.json();
                    return data.candidates?.[0]?.content?.parts?.[0]?.text;
                } catch (error) {
                    if (i === retries - 1) throw error;
                    await new Promise(resolve => setTimeout(resolve, delay * 2 ** i));
                }
            }
        }

        function updateResultUI(data) {
            plantName.textContent = data.plant_name || 'N/A';
            plantBenefits.textContent = data.benefits || 'N/A';
            diseaseName.textContent = data.disease || 'N/A';
            remedyText.textContent = data.remedy || 'N/A';
            
            plantNameWrapper.classList.remove('hidden');
            benefitsWrapper.classList.remove('hidden');
            diseaseWrapper.classList.remove('hidden');
            remedyWrapper.classList.remove('hidden');
            geminiFeature.classList.remove('hidden');
        }

        function resetUI() {
            analyzeBtn.disabled = true;
            errorText.textContent = '';
            result.classList.add('hidden');
            languageSelector.value = 'English';
            originalAnalysisData = {};
            currentCareGuide = "";
            careGuideWrapper.classList.add('hidden');
        }
    