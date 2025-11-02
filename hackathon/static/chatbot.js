/**
 * AI-Powered Multilingual Chatbot for AgriSmart
 * Handles chat UI, voice input/output, and API integration
 */

// Chatbot state
let chatbotState = {
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    currentLanguage: 'en',
    recognition: null,
    synthesis: null,
    isListening: false,
    isResizing: false,
    isDragging: false,
    startX: 0,
    startY: 0,
    startWidth: 0,
    startHeight: 0,
    startLeft: 0,
    startTop: 0,
    defaultSize: { width: 380, height: 600 },
    currentSize: { width: 380, height: 600 }
};

// Initialize chatbot
document.addEventListener('DOMContentLoaded', function() {
    initializeChatbot();
    loadSupportedLanguages();
    
    // Initialize Web Speech API if available
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        initializeSpeechRecognition();
    }
    
    if ('speechSynthesis' in window) {
        chatbotState.synthesis = window.speechSynthesis;
    }
});

function initializeChatbot() {
    const chatbotWidget = document.getElementById('chatbot-widget');
    const chatbotHeader = document.getElementById('chatbot-header');
    const chatbotBody = document.getElementById('chatbot-body');
    const chatbotToggleBtn = document.getElementById('chatbot-toggle-btn');
    const minimizeBtn = document.getElementById('chatbot-minimize');
    const closeBtn = document.getElementById('chatbot-close');
    const sendBtn = document.getElementById('chatbot-send');
    const inputField = document.getElementById('chatbot-input');
    const voiceBtn = document.getElementById('chatbot-voice-btn');
    const languageBtn = document.getElementById('chatbot-language-btn');
    
    // Initialize resize and drag functionality
    initializeResize();
    initializeDrag();
    
    // Update language display
    updateLanguageDisplay();
    
    // Toggle chatbot from floating button
    if (chatbotToggleBtn) {
        chatbotToggleBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleChatbot();
        });
    }
    
    // Toggle chatbot from header
    chatbotHeader.addEventListener('click', function(e) {
        if (e.target === minimizeBtn || e.target === closeBtn || e.target === languageBtn) return;
        // Don't toggle on header click - only drag
    });
    
    minimizeBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (chatbotState.isMaximized) {
            restoreSize();
        } else if (chatbotState.isMinimized) {
            toggleChatbot();
        } else {
            minimizeChatbot();
        }
    });
    
    // Double-click header to maximize
    chatbotHeader.addEventListener('dblclick', function(e) {
        if (e.target === minimizeBtn || e.target === closeBtn || e.target === languageBtn) return;
        if (chatbotState.isMaximized) {
            restoreSize();
        } else {
            maximizeChatbot();
        }
    });
    
    closeBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        closeChatbot();
    });
    
    languageBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        openLanguageModal();
    });
    
    // Send message
    sendBtn.addEventListener('click', sendMessage);
    inputField.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Voice input
    voiceBtn.addEventListener('click', toggleVoiceInput);
    
    // Restore size from localStorage if available
    const savedSize = localStorage.getItem('chatbotSize');
    if (savedSize) {
        try {
            const size = JSON.parse(savedSize);
            setChatbotSize(size.width, size.height);
        } catch (e) {
            console.error('Error loading saved chatbot size:', e);
        }
    }
    
    // Initial greeting - only show when chatbot is opened
    // Will be triggered by toggleChatbot
}

function showWelcomeMessage() {
    const messagesContainer = document.getElementById('chatbot-messages');
    // Check if messages container is empty
    if (messagesContainer && messagesContainer.children.length === 0) {
        const greeting = getLocalizedGreeting();
        addBotMessage(greeting, true);
    }
}

function getLocalizedGreeting() {
    const greetings = {
        'en': "Hello! I'm KrishiSetu Assistant. How can I help you today? You can ask about crops, weather, fertilizers, diseases, or schedules. 🌾",
        'hi': "नमस्ते! मैं KrishiSetu Assistant हूं। मैं आज आपकी कैसे मदद कर सकता हूं? आप फसलों, मौसम, उर्वरक, रोग या अनुसूची के बारे में पूछ सकते हैं। 🌾",
        'te': "నమస్కారం! నేను KrishiSetu Assistant. నేను ఈరోజు మీకు ఎలా సహాయం చేయగలను? మీరు పంటలు, వాతావరణం, ఎరువులు, వ్యాధులు లేదా షెడ్యూల్ గురించి అడగవచ్చు. 🌾",
        'ta': "வணக்கம்! நான் KrishiSetu Assistant. இன்று உங்களுக்கு எவ்வாறு உதவ முடியும்? பயிர்கள், வானிலை, உரங்கள், நோய்கள் அல்லது அட்டவணைகளைப் பற்றி நீங்கள் கேட்கலாம். 🌾",
        'kn': "ನಮಸ್ಕಾರ! ನಾನು KrishiSetu Assistant. ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು? ನೀವು ಬೆಳೆಗಳು, ಹವಾಮಾನ, ಗೊಬ್ಬರಗಳು, ರೋಗಗಳು ಅಥವಾ ವೇಳಾಪಟ್ಟಿಗಳ ಬಗ್ಗೆ ಕೇಳಬಹುದು. 🌾"
    };
    return greetings[chatbotState.currentLanguage] || greetings['en'];
}

function toggleChatbot() {
    const chatbotWidget = document.getElementById('chatbot-widget');
    const chatbotToggleBtn = document.getElementById('chatbot-toggle-btn');
    chatbotState.isOpen = !chatbotState.isOpen;
    
    if (chatbotState.isOpen) {
        chatbotWidget.classList.remove('chatbot-hidden');
        chatbotWidget.classList.add('chatbot-visible', 'chatbot-open');
        chatbotState.isMinimized = false;
        if (chatbotToggleBtn) {
            chatbotToggleBtn.classList.add('hidden');
        }
        // Show welcome message if chat is empty
        setTimeout(() => {
            showWelcomeMessage();
        }, 300);
    } else {
        chatbotWidget.classList.remove('chatbot-visible', 'chatbot-open');
        chatbotWidget.classList.add('chatbot-hidden');
        if (chatbotToggleBtn) {
            chatbotToggleBtn.classList.remove('hidden');
        }
    }
}

function minimizeChatbot() {
    const chatbotWidget = document.getElementById('chatbot-widget');
    const chatbotToggleBtn = document.getElementById('chatbot-toggle-btn');
    chatbotState.isMinimized = !chatbotState.isMinimized;
    
    if (chatbotState.isMinimized) {
        chatbotWidget.classList.remove('chatbot-visible', 'chatbot-open');
        chatbotWidget.classList.add('chatbot-hidden');
        if (chatbotToggleBtn) {
            chatbotToggleBtn.classList.remove('hidden');
        }
        chatbotState.isOpen = false;
    } else {
        chatbotWidget.classList.remove('chatbot-hidden');
        chatbotWidget.classList.add('chatbot-visible', 'chatbot-open');
        if (chatbotToggleBtn) {
            chatbotToggleBtn.classList.add('hidden');
        }
        chatbotState.isOpen = true;
    }
}

function closeChatbot() {
    const chatbotWidget = document.getElementById('chatbot-widget');
    const chatbotToggleBtn = document.getElementById('chatbot-toggle-btn');
    chatbotWidget.classList.remove('chatbot-visible', 'chatbot-open');
    chatbotWidget.classList.add('chatbot-hidden');
    chatbotState.isOpen = false;
    chatbotState.isMinimized = true;
    if (chatbotToggleBtn) {
        chatbotToggleBtn.classList.remove('hidden');
    }
}

async function sendMessage() {
    const inputField = document.getElementById('chatbot-input');
    const message = inputField.value.trim();
    
    if (!message) return;
    
    // Add user message to chat
    addUserMessage(message);
    inputField.value = '';
    
    // Show typing indicator
    showTypingIndicator();
    
    try {
        const response = await fetch('/api/chatbot/message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                language: chatbotState.currentLanguage
            })
        });
        
        const data = await response.json();
        
        hideTypingIndicator();
        
        if (data.success) {
            addBotMessage(data.response, true);
            
            // Add action buttons if available
            if (data.actions && data.actions.length > 0) {
                addActionButtons(data.actions);
            }
            
            // Speak response if voice is enabled
            if (chatbotState.synthesis) {
                speakMessage(data.response);
            }
        } else {
            addBotMessage("Sorry, I encountered an error. Please try again.", false);
        }
    } catch (error) {
        hideTypingIndicator();
        addBotMessage("Sorry, I'm having trouble connecting. Please check your internet connection.", false);
        console.error('Chatbot error:', error);
    }
}

function addUserMessage(message) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = 'chatbot-message user-message';
    messageDiv.innerHTML = `
        <div class="message-content">${escapeHtml(message)}</div>
        <div class="message-time">${getCurrentTime()}</div>
    `;
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

function addBotMessage(message, isSuccess = true) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `chatbot-message bot-message ${isSuccess ? '' : 'error'}`;
    messageDiv.innerHTML = `
        <div class="message-content">${formatMessage(message)}</div>
        <div class="message-time">${getCurrentTime()}</div>
    `;
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

function addActionButtons(actions) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'chatbot-actions';
    
    actions.forEach(action => {
        const btn = document.createElement('button');
        btn.className = 'chatbot-action-btn';
        btn.textContent = action.label;
        btn.onclick = () => handleAction(action);
        actionsDiv.appendChild(btn);
    });
    
    messagesContainer.appendChild(actionsDiv);
    scrollToBottom();
}

function handleAction(action) {
    const messages = {
        'open_weather': {
            'en': "I've opened the weather section. Enter your city name to get weather information.",
            'hi': "मैंने मौसम अनुभाग खोल दिया है। मौसम जानकारी प्राप्त करने के लिए अपने शहर का नाम दर्ज करें।",
            'te': "నేను వాతావరణం విభాగాన్ని తెరిచాను. వాతావరణ సమాచారం పొందడానికి మీ నగరం పేరు నమోదు చేయండి.",
            'ta': "நான் வானிலை பிரிவைத் திறந்துள்ளேன். வானிலை தகவலைப் பெற உங்கள் நகரத்தின் பெயரை உள்ளிடவும்."
        },
        'open_fertilizer': {
            'en': "I've opened the fertilizer recommendation section. Please enter your crop and NPK values.",
            'hi': "मैंने उर्वरक सिफारिश अनुभाग खोल दिया है। कृपया अपनी फसल और NPK मान दर्ज करें।",
            'te': "నేను ఎరువు సిఫార్సు విభాగాన్ని తెరిచాను. దయచేసి మీ పంట మరియు NPK విలువలను నమోదు చేయండి.",
            'ta': "நான் உர பரிந்துரை பிரிவைத் திறந்துள்ளேன். தயவுசெய்து உங்கள் பயிர் மற்றும் NPK மதிப்புகளை உள்ளிடவும்."
        },
        'open_disease': {
            'en': "I've opened the disease detection section. Upload an image or use your camera to detect crop diseases.",
            'hi': "मैंने रोग पहचान अनुभाग खोल दिया है। फसल रोगों का पता लगाने के लिए एक छवि अपलोड करें या अपने कैमरे का उपयोग करें।",
            'te': "నేను వ్యాధి గుర్తింపు విభాగాన్ని తెరిచాను. పంట వ్యాధులను గుర్తించడానికి చిత్రాన్ని అప్‌లోడ్ చేయండి లేదా మీ కెమెరాను ఉపయోగించండి.",
            'ta': "நான் நோய் கண்டறிதல் பிரிவைத் திறந்துள்ளேன். பயிர் நோய்களைக் கண்டறிய ஒரு படத்தைப் பதிவேற்றவும் அல்லது உங்கள் கேமராவைப் பயன்படுத்தவும்."
        },
        'open_schedule': {
            'en': "I've opened the crop schedule section. Enter a crop name to get its schedule.",
            'hi': "मैंने फसल अनुसूची अनुभाग खोल दिया है। अनुसूची प्राप्त करने के लिए एक फसल का नाम दर्ज करें।",
            'te': "నేను పంట షెడ్యూల్ విభాగాన్ని తెరిచాను. దాని షెడ్యూల్ పొందడానికి పంట పేరు నమోదు చేయండి.",
            'ta': "நான் பயிர் அட்டவணை பிரிவைத் திறந்துள்ளேன். அட்டவணையைப் பெற ஒரு பயிரின் பெயரை உள்ளிடவும்."
        }
    };
    
    const actionMessages = messages[action.action] || messages['open_weather'];
    const message = actionMessages[chatbotState.currentLanguage] || actionMessages['en'];
    
    switch(action.action) {
        case 'open_weather':
            document.getElementById('weather').scrollIntoView({ behavior: 'smooth' });
            addBotMessage(message, true);
            break;
        case 'open_fertilizer':
            document.getElementById('fertilizer').scrollIntoView({ behavior: 'smooth' });
            addBotMessage(message, true);
            break;
        case 'open_disease':
            document.getElementById('disease').scrollIntoView({ behavior: 'smooth' });
            addBotMessage(message, true);
            break;
        case 'open_schedule':
            document.getElementById('schedule').scrollIntoView({ behavior: 'smooth' });
            addBotMessage(message, true);
            break;
    }
}

function formatMessage(message) {
    // Convert newlines to <br>
    return escapeHtml(message).replace(/\n/g, '<br>');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function scrollToBottom() {
    const messagesContainer = document.getElementById('chatbot-messages');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function showTypingIndicator() {
    const messagesContainer = document.getElementById('chatbot-messages');
    const typingDiv = document.createElement('div');
    typingDiv.id = 'typing-indicator';
    typingDiv.className = 'chatbot-message bot-message typing';
    typingDiv.innerHTML = `
        <div class="message-content">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
        </div>
    `;
    messagesContainer.appendChild(typingDiv);
    scrollToBottom();
}

function hideTypingIndicator() {
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

// Voice Input Functions
function initializeSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    
    chatbotState.recognition = new SpeechRecognition();
    chatbotState.recognition.continuous = false;
    chatbotState.recognition.interimResults = false;
    chatbotState.recognition.lang = getLanguageCode(chatbotState.currentLanguage);
    
    chatbotState.recognition.onresult = function(event) {
        const transcript = event.results[0][0].transcript;
        document.getElementById('chatbot-input').value = transcript;
        sendMessage();
    };
    
    chatbotState.recognition.onerror = function(event) {
        console.error('Speech recognition error:', event.error);
        addBotMessage("Sorry, I couldn't hear you clearly. Please try again.", false);
        chatbotState.isListening = false;
        updateVoiceButton();
    };
    
    chatbotState.recognition.onend = function() {
        chatbotState.isListening = false;
        updateVoiceButton();
    };
}

function toggleVoiceInput() {
    if (!chatbotState.recognition) {
        addBotMessage("Voice input is not supported in your browser. Please type your message.", false);
        return;
    }
    
    if (chatbotState.isListening) {
        chatbotState.recognition.stop();
        chatbotState.isListening = false;
    } else {
        chatbotState.recognition.lang = getLanguageCode(chatbotState.currentLanguage);
        chatbotState.recognition.start();
        chatbotState.isListening = true;
    }
    updateVoiceButton();
}

function updateVoiceButton() {
    const voiceBtn = document.getElementById('chatbot-voice-btn');
    if (chatbotState.isListening) {
        voiceBtn.classList.add('listening');
        voiceBtn.title = 'Listening... Click to stop';
    } else {
        voiceBtn.classList.remove('listening');
        voiceBtn.title = 'Voice Input';
    }
}

function speakMessage(message) {
    if (!chatbotState.synthesis) return;
    
    // Stop any ongoing speech
    chatbotState.synthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = getLanguageCode(chatbotState.currentLanguage);
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    chatbotState.synthesis.speak(utterance);
}

function getLanguageCode(lang) {
    const langMap = {
        'en': 'en-US',
        'hi': 'hi-IN',
        'te': 'te-IN',
        'ta': 'ta-IN',
        'kn': 'kn-IN',
        'ml': 'ml-IN',
        'mr': 'mr-IN',
        'pa': 'pa-IN',
        'gu': 'gu-IN',
        'bn': 'bn-IN'
    };
    return langMap[lang] || 'en-US';
}

// Language Selection
async function loadSupportedLanguages() {
    try {
        const response = await fetch('/api/chatbot/languages');
        const data = await response.json();
        
        const languageList = document.getElementById('language-list');
        languageList.innerHTML = '';
        
        data.languages.forEach(lang => {
            const langItem = document.createElement('div');
            langItem.className = 'language-item';
            if (lang.code === chatbotState.currentLanguage) {
                langItem.classList.add('active');
            }
            langItem.innerHTML = `
                <span class="language-name">${lang.name}</span>
                ${lang.code === chatbotState.currentLanguage ? '<span class="language-check">✓</span>' : ''}
            `;
            langItem.onclick = () => selectLanguage(lang.code);
            languageList.appendChild(langItem);
        });
    } catch (error) {
        console.error('Error loading languages:', error);
    }
}

function selectLanguage(langCode) {
    chatbotState.currentLanguage = langCode;
    closeLanguageModal();
    updateLanguageDisplay();
    updateInputPlaceholder();
    
    if (chatbotState.recognition) {
        chatbotState.recognition.lang = getLanguageCode(langCode);
    }
    
    // Translate the message based on selected language
    const langChangeMessages = {
        'en': 'Language changed. How can I help you?',
        'hi': 'भाषा बदल दी गई। मैं आपकी कैसे मदद कर सकता हूं?',
        'te': 'భాష మార్చబడింది. నేను మీకు ఎలా సహాయం చేయగలను?',
        'ta': 'மொழி மாற்றப்பட்டது. நான் உங்களுக்கு எவ்வாறு உதவ முடியும்?',
        'kn': 'ಭಾಷೆ ಬದಲಾಯಿಸಲಾಗಿದೆ. ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?',
        'ml': 'ഭാഷ മാറ്റി. എനിക്ക് നിങ്ങൾക്ക് എങ്ങനെ സഹായിക്കാനാകും?',
        'mr': 'भाषा बदलली. मी तुम्हाला कशी मदत करू शकतो?',
        'pa': 'ਭਾਸ਼ਾ ਬਦਲੀ ਗਈ। ਮੈਂ ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ?',
        'gu': 'ભાષા બદલાઈ. હું તમારી કેવી રીતે સહાય કરી શકું?',
        'bn': 'ভাষা পরিবর্তন করা হয়েছে। আমি আপনাকে কীভাবে সাহায্য করতে পারি?'
    };
    
    const message = langChangeMessages[langCode] || langChangeMessages['en'];
    addBotMessage(message, true);
    
    // Preserve chat history - no need to clear, just update language
}

function openLanguageModal() {
    document.getElementById('language-modal').style.display = 'flex';
    loadSupportedLanguages();
}

function closeLanguageModal() {
    document.getElementById('language-modal').style.display = 'none';
}

function updateLanguageDisplay() {
    const languageNames = {
        'en': 'English',
        'hi': 'हिंदी',
        'te': 'తెలుగు',
        'ta': 'தமிழ்',
        'kn': 'ಕನ್ನಡ',
        'ml': 'മലയാളം',
        'mr': 'मराठी',
        'pa': 'ਪੰਜਾਬੀ',
        'gu': 'ગુજરાતી',
        'bn': 'বাংলা'
    };
    
    const langName = languageNames[chatbotState.currentLanguage] || 'English';
    const langIndicator = document.getElementById('current-language-indicator');
    if (langIndicator) {
        langIndicator.textContent = `(${langName})`;
    }
}

function updateInputPlaceholder() {
    const placeholders = {
        'en': 'Type your message...',
        'hi': 'अपना संदेश टाइप करें...',
        'te': 'మీ సందేశాన్ని టైప్ చేయండి...',
        'ta': 'உங்கள் செய்தியை தட்டச்சு செய்யவும்...',
        'kn': 'ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ಟೈಪ್ ಮಾಡಿ...',
        'ml': 'നിങ്ങളുടെ സന്ദേശം ടൈപ്പ് ചെയ്യുക...',
        'mr': 'आपला संदेश टाइप करा...',
        'pa': 'ਆਪਣਾ ਸੁਨੇਹਾ ਟਾਈਪ ਕਰੋ...',
        'gu': 'તમારો સંદેશ ટાઇપ કરો...',
        'bn': 'আপনার বার্তা টাইপ করুন...'
    };
    const input = document.getElementById('chatbot-input');
    if (input) {
        input.placeholder = placeholders[chatbotState.currentLanguage] || placeholders['en'];
    }
}

// Resize and Drag Functionality
function initializeResize() {
    const chatbotWidget = document.getElementById('chatbot-widget');
    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'chatbot-resize-handle';
    resizeHandle.innerHTML = '⋰';
    chatbotWidget.appendChild(resizeHandle);
    
    resizeHandle.addEventListener('mousedown', function(e) {
        e.preventDefault();
        e.stopPropagation();
        chatbotState.isResizing = true;
        chatbotState.startX = e.clientX;
        chatbotState.startY = e.clientY;
        chatbotState.startWidth = chatbotWidget.offsetWidth;
        chatbotState.startHeight = chatbotWidget.offsetHeight;
        
        document.addEventListener('mousemove', handleResize);
        document.addEventListener('mouseup', stopResize);
    });
}

function handleResize(e) {
    if (!chatbotState.isResizing) return;
    
    const chatbotWidget = document.getElementById('chatbot-widget');
    const deltaX = e.clientX - chatbotState.startX;
    const deltaY = e.clientY - chatbotState.startY;
    
    const newWidth = Math.max(300, Math.min(window.innerWidth - 40, chatbotState.startWidth + deltaX));
    const newHeight = Math.max(400, Math.min(window.innerHeight - 40, chatbotState.startHeight + deltaY));
    
    setChatbotSize(newWidth, newHeight);
}

function stopResize() {
    chatbotState.isResizing = false;
    document.removeEventListener('mousemove', handleResize);
    document.removeEventListener('mouseup', stopResize);
    
    // Save size to localStorage
    localStorage.setItem('chatbotSize', JSON.stringify(chatbotState.currentSize));
}

function initializeDrag() {
    const chatbotWidget = document.getElementById('chatbot-widget');
    const chatbotHeader = document.getElementById('chatbot-header');
    
    chatbotHeader.addEventListener('mousedown', function(e) {
        // Don't start drag if clicking on buttons
        if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
            return;
        }
        
        if (chatbotWidget.offsetWidth >= window.innerWidth - 40) {
            return; // Don't drag if maximized
        }
        
        chatbotState.isDragging = true;
        chatbotState.startX = e.clientX - chatbotWidget.offsetLeft;
        chatbotState.startY = e.clientY - chatbotWidget.offsetTop;
        
        chatbotWidget.style.transition = 'none';
        
        document.addEventListener('mousemove', handleDrag);
        document.addEventListener('mouseup', stopDrag);
    });
}

function handleDrag(e) {
    if (!chatbotState.isDragging) return;
    
    const chatbotWidget = document.getElementById('chatbot-widget');
    const newLeft = e.clientX - chatbotState.startX;
    const newTop = e.clientY - chatbotState.startY;
    
    // Constrain to viewport
    const maxLeft = window.innerWidth - chatbotWidget.offsetWidth;
    const maxTop = window.innerHeight - chatbotWidget.offsetHeight;
    
    // Keep centered horizontally, allow vertical movement
    const centeredLeft = (window.innerWidth - chatbotWidget.offsetWidth) / 2;
    chatbotWidget.style.left = centeredLeft + 'px';
    chatbotWidget.style.top = Math.max(0, Math.min(maxTop, newTop)) + 'px';
    chatbotWidget.style.right = 'auto';
    chatbotWidget.style.bottom = 'auto';
    chatbotWidget.style.transform = 'translateX(-50%)';
}

function stopDrag() {
    chatbotState.isDragging = false;
    const chatbotWidget = document.getElementById('chatbot-widget');
    chatbotWidget.style.transition = '';
    
    document.removeEventListener('mousemove', handleDrag);
    document.removeEventListener('mouseup', stopDrag);
}

function setChatbotSize(width, height) {
    const chatbotWidget = document.getElementById('chatbot-widget');
    chatbotState.currentSize.width = width;
    chatbotState.currentSize.height = height;
    
    chatbotWidget.style.width = width + 'px';
    chatbotWidget.style.height = height + 'px';
    
    // Save to localStorage
    localStorage.setItem('chatbotSize', JSON.stringify(chatbotState.currentSize));
}

function restoreSize() {
    chatbotState.isMaximized = false;
    const chatbotWidget = document.getElementById('chatbot-widget');
    const minimizeBtn = document.getElementById('chatbot-minimize');
    
    chatbotWidget.classList.remove('chatbot-maximized');
    minimizeBtn.textContent = '−';
    
    setChatbotSize(chatbotState.defaultSize.width, chatbotState.defaultSize.height);
    
    // Reset position to centered
    chatbotWidget.style.left = '50%';
    chatbotWidget.style.top = 'auto';
    chatbotWidget.style.right = 'auto';
    chatbotWidget.style.bottom = '120px';
    chatbotWidget.style.transform = 'translateX(-50%)';
}

function maximizeChatbot() {
    chatbotState.isMaximized = true;
    const chatbotWidget = document.getElementById('chatbot-widget');
    const minimizeBtn = document.getElementById('chatbot-minimize');
    
    chatbotWidget.classList.add('chatbot-maximized');
    minimizeBtn.textContent = '□'; // Restore icon
    
    chatbotWidget.style.width = 'calc(100vw - 60px)';
    chatbotWidget.style.height = 'calc(100vh - 100px)';
    chatbotWidget.style.left = '50%';
    chatbotWidget.style.top = '50px';
    chatbotWidget.style.right = 'auto';
    chatbotWidget.style.bottom = 'auto';
    chatbotWidget.style.transform = 'translateX(-50%)';
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('language-modal');
    if (event.target === modal) {
        closeLanguageModal();
    }
}

