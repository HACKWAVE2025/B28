"""
AI-Powered Multilingual Chatbot for AgriSmart
Handles user queries, connects with existing APIs, and provides personalized recommendations
"""
from flask import request, jsonify, session
import json
import re
from datetime import datetime
import requests
import os

# Translation dictionary for common phrases (can be extended with API)
TRANSLATIONS = {
    'hi': {  # Hindi
        'greeting': 'नमस्ते! मैं आपकी कैसे मदद कर सकता हूं?',
        'ask_crop': 'आप कौन सी फसल उगाना चाहते हैं?',
        'ask_location': 'आप किस राज्य/क्षेत्र से हैं?',
        'recommendation': 'सिफारिश',
        'weather': 'मौसम',
        'fertilizer': 'उर्वरक',
        'disease': 'रोग',
        'schedule': 'अनुसूची'
    },
    'te': {  # Telugu
        'greeting': 'నమస్కారం! నేను మీకు ఎలా సహాయం చేయగలను?',
        'ask_crop': 'మీరు ఏ పంట పండించాలనుకుంటున్నారు?',
        'ask_location': 'మీరు ఏ రాష్ట్రం/ప్రాంతం నుండి వస్తున్నారు?',
        'recommendation': 'సిఫార్సు',
        'weather': 'వాతావరణం',
        'fertilizer': 'ఎరువు',
        'disease': 'వ్యాధి',
        'schedule': 'షెడ్యూల్'
    },
    'ta': {  # Tamil
        'greeting': 'வணக்கம்! நான் உங்களுக்கு எவ்வாறு உதவ முடியும்?',
        'ask_crop': 'நீங்கள் எந்த பயிரை வளர்க்க விரும்புகிறீர்கள்?',
        'ask_location': 'நீங்கள் எந்த மாநிலம்/பகுதியிலிருந்து வருகிறீர்கள்?',
        'recommendation': 'பரிந்துரை',
        'weather': 'வானிலை',
        'fertilizer': 'உரம்',
        'disease': 'நோய்',
        'schedule': 'அட்டவணை'
    },
    'en': {  # English
        'greeting': 'Hello! How can I help you today?',
        'ask_crop': 'Which crop would you like to grow?',
        'ask_location': 'Which state/region are you from?',
        'recommendation': 'Recommendation',
        'weather': 'Weather',
        'fertilizer': 'Fertilizer',
        'disease': 'Disease',
        'schedule': 'Schedule'
    }
}

def detect_language(text):
    """Simple language detection based on Unicode ranges"""
    # Check for Devanagari (Hindi, Marathi)
    if re.search(r'[\u0900-\u097F]', text):
        return 'hi'
    # Check for Telugu
    elif re.search(r'[\u0C00-\u0C7F]', text):
        return 'te'
    # Check for Tamil
    elif re.search(r'[\u0B80-\u0BFF]', text):
        return 'ta'
    # Check for Kannada
    elif re.search(r'[\u0C80-\u0CFF]', text):
        return 'kn'
    # Check for Malayalam
    elif re.search(r'[\u0D00-\u0D7F]', text):
        return 'ml'
    # Check for Gujarati
    elif re.search(r'[\u0A80-\u0AFF]', text):
        return 'gu'
    # Check for Bengali
    elif re.search(r'[\u0980-\u09FF]', text):
        return 'bn'
    # Default to English
    return 'en'

def translate_text(text, target_lang='en', source_lang='en'):
    """
    Translate text to target language
    Uses multiple translation strategies:
    1. Google Translate API (if GOOGLE_TRANSLATE_API_KEY is set)
    2. MyMemory Translation API (free alternative)
    3. Returns original if translation fails
    """
    if target_lang == 'en' or not text:
        return text
    
    # Try Google Translate API first
    google_api_key = os.getenv('GOOGLE_TRANSLATE_API_KEY')
    if google_api_key:
        try:
            url = f"https://translation.googleapis.com/language/translate/v2?key={google_api_key}"
            payload = {
                'q': text,
                'source': source_lang,
                'target': target_lang,
                'format': 'text'
            }
            response = requests.post(url, data=payload, timeout=5)
            if response.status_code == 200:
                result = response.json()
                return result['data']['translations'][0]['translatedText']
        except Exception as e:
            print(f"Google Translate API error: {e}")
    
    # Fallback to MyMemory Translation API (free, no key needed)
    try:
        lang_map = {
            'hi': 'hi',
            'te': 'te',
            'ta': 'ta',
            'kn': 'kn',
            'ml': 'ml',
            'mr': 'mr',
            'pa': 'pa',
            'gu': 'gu',
            'bn': 'bn'
        }
        
        target_code = lang_map.get(target_lang, target_lang)
        source_code = lang_map.get(source_lang, source_lang) if source_lang != 'en' else 'en'
        
        url = f"https://api.mymemory.translated.net/get"
        params = {
            'q': text,
            'langpair': f'{source_code}|{target_code}'
        }
        response = requests.get(url, params=params, timeout=5)
        if response.status_code == 200:
            result = response.json()
            if result.get('responseStatus') == 200:
                translated = result['responseData']['translatedText']
                # MyMemory sometimes returns the same text if translation fails
                if translated and translated != text:
                    return translated
    except Exception as e:
        print(f"MyMemory Translation API error: {e}")
    
    # Final fallback: use stored translations for common phrases
    if text in TRANSLATIONS.get('en', {}).values():
        # Find the key and return translation
        for key, value in TRANSLATIONS.get('en', {}).items():
            if value == text:
                return TRANSLATIONS.get(target_lang, {}).get(key, text)
    
    # Return original text if all translation attempts fail
    return text

def translate_key(key, lang='en'):
    """Get translation for a key"""
    if lang in TRANSLATIONS and key in TRANSLATIONS[lang]:
        return TRANSLATIONS[lang][key]
    return TRANSLATIONS['en'].get(key, key)

def extract_intent(user_message):
    """Extract user intent from message"""
    message_lower = user_message.lower()
    
    intents = {
        'weather': ['weather', 'rain', 'temperature', 'मौसम', 'వాతావరణం', 'வானிலை', 'humidity', 'forecast'],
        'fertilizer': ['fertilizer', 'fertiliser', 'npk', 'nitrogen', 'phosphorus', 'potassium', 'उर्वरक', 'ఎరువు', 'உரம்', 'urea', 'dap'],
        'crop_selection': ['crop', 'paddy', 'rice', 'wheat', 'maize', 'cotton', 'फसल', 'పంట', 'பயிர்', 'which crop', 'best crop'],
        'disease': ['disease', 'sick', 'infected', 'pest', 'treatment', 'रोग', 'వ్యాధి', 'நோய்', 'pesticide'],
        'schedule': ['schedule', 'sowing', 'harvesting', 'planting', 'time', 'अनुसूची', 'షెడ్యూల్', 'அட்டவணை', 'when to'],
        'rotation': ['rotation', 'next crop', 'crop rotation', 'फसल चक्र', 'పంట భ్రమణం'],
        'greeting': ['hello', 'hi', 'namaste', 'नमस्ते', 'नमस्कार', 'வணக்கம்', 'నమస్కారం'],
        'yield': ['yield', 'production', 'productivity', 'output', 'उत्पादन', 'ఉత్పాదకత', 'விளைச்சல்']
    }
    
    for intent, keywords in intents.items():
        if any(keyword in message_lower for keyword in keywords):
            return intent
    
    return 'general'

def extract_entities(user_message):
    """Extract entities like crop names, locations, etc."""
    entities = {
        'crop': None,
        'location': None,
        'npk_values': None
    }
    
    # Crop detection
    crops = ['rice', 'wheat', 'maize', 'corn', 'cotton', 'sugarcane', 'paddy', 'barley', 
             'potato', 'tomato', 'soybean', 'groundnut', 'चावल', 'गेहूं', 'मक्का', 
             'బియ్యం', 'గోధుమ', 'వరి', 'அரிசி', 'கோதுமை']
    message_lower = user_message.lower()
    for crop in crops:
        if crop in message_lower:
            entities['crop'] = crop
            break
    
    # Location detection (Indian states)
    states = ['punjab', 'haryana', 'uttar pradesh', 'madhya pradesh', 'maharashtra', 
              'karnataka', 'tamil nadu', 'andhra pradesh', 'telangana', 'west bengal',
              'bihar', 'rajasthan', 'gujarat', 'odisha', 'assam']
    for state in states:
        if state in message_lower:
            entities['location'] = state
            break
    
    # NPK values extraction
    npk_pattern = r'[npk]\s*[:=]?\s*(\d+)'
    npk_matches = re.findall(npk_pattern, message_lower)
    if len(npk_matches) >= 2:
        entities['npk_values'] = [int(n) for n in npk_matches[:3]]
    
    return entities

def generate_response(intent, entities, session_data, lang='en'):
    """Generate chatbot response based on intent and context"""
    responses = {
        'greeting': translate_key('greeting', lang),
        'weather': f"I can help you with weather information. {translate_key('ask_location', lang)} Or tell me a city name.",
        'fertilizer': f"I can provide fertilizer recommendations. {translate_key('ask_crop', lang)} Also, do you have NPK values from a soil test?",
        'crop_selection': f"I can help you choose the best crop. {translate_key('ask_location', lang)}",
        'disease': "I can help identify crop diseases. Please upload an image or describe the symptoms.",
        'schedule': f"I can provide crop schedules. {translate_key('ask_crop', lang)}",
        'rotation': f"I can suggest crop rotation patterns. {translate_key('ask_location', lang)}",
        'yield': "I can help improve your crop yield. Tell me about your current crop and practices.",
        'general': "I'm here to help with agriculture-related queries. You can ask about crops, weather, fertilizers, diseases, schedules, or crop rotation."
    }
    
    # Store entities in session
    if entities['crop']:
        session_data['crop'] = entities['crop']
    if entities['location']:
        session_data['location'] = entities['location']
    
    base_response = responses.get(intent, responses['general'])
    
    # Add personalized suggestions
    suggestions = []
    if session_data.get('crop'):
        suggestions.append(f"For {session_data['crop']}, I can help with:")
        suggestions.append("- Fertilizer recommendations")
        suggestions.append("- Sowing/harvesting schedules")
        suggestions.append("- Disease detection")
    
    if suggestions:
        base_response += "\n\n" + "\n".join(suggestions)
    
    return base_response

def register_chatbot_routes(app):
    """Register chatbot routes with Flask app"""
    
    @app.route('/api/chatbot/message', methods=['POST'])
    def chatbot_message():
        """Handle chatbot messages"""
        try:
            data = request.json
            if not data:
                return jsonify({"error": "No data provided"}), 400
            
            user_message = data.get('message', '').strip()
            language = data.get('language', 'en') or detect_language(user_message)
            
            if not user_message:
                return jsonify({"error": "Message cannot be empty"}), 400
            
            # Get or create session data
            if 'chatbot_session' not in session:
                session['chatbot_session'] = {
                    'crop': None,
                    'location': None,
                    'soil_type': None,
                    'npk_values': None,
                    'conversation_history': []
                }
            
            session_data = session['chatbot_session']
            
            # Detect source language of user message if not English
            source_lang = detect_language(user_message)
            
            # Extract intent and entities (process in English internally)
            # Translate user message to English for processing if needed
            if source_lang != 'en':
                # For processing, we'll use English keywords but keep original message
                user_message_en = translate_text(user_message, 'en', source_lang)
                if not user_message_en or user_message_en == user_message:
                    # If translation failed, use original
                    user_message_en = user_message
            else:
                user_message_en = user_message
            
            intent = extract_intent(user_message_en)
            entities = extract_entities(user_message_en)
            
            # Generate response in English first
            response_text_en = generate_response(intent, entities, session_data, 'en')
            
            # Translate response to user's selected language
            if language != 'en':
                response_text = translate_text(response_text_en, language, 'en')
                # If translation failed, use English
                if not response_text or response_text == response_text_en:
                    response_text = response_text_en
            else:
                response_text = response_text_en
            
            # Translate action labels too
            actions = []
            if intent == 'weather':
                actions.append({'type': 'weather', 'label': translate_text('Check Weather', language), 'action': 'open_weather'})
            elif intent == 'fertilizer':
                actions.append({'type': 'fertilizer', 'label': translate_text('Get Fertilizer Recommendation', language), 'action': 'open_fertilizer'})
            elif intent == 'disease':
                actions.append({'type': 'disease', 'label': translate_text('Detect Disease', language), 'action': 'open_disease'})
            elif intent == 'schedule':
                actions.append({'type': 'schedule', 'label': translate_text('View Crop Schedule', language), 'action': 'open_schedule'})
            
            # Add to conversation history
            session_data['conversation_history'].append({
                'user': user_message,
                'bot': response_text,
                'timestamp': datetime.now().isoformat(),
                'intent': intent,
                'language': language
            })
            
            # Limit history to last 10 messages
            if len(session_data['conversation_history']) > 10:
                session_data['conversation_history'] = session_data['conversation_history'][-10:]
            
            return jsonify({
                "success": True,
                "response": response_text,
                "response_en": response_text_en,  # Keep English version for reference
                "intent": intent,
                "entities": entities,
                "language": language,
                "source_language": source_lang,
                "actions": actions,
                "session_data": {
                    'crop': session_data.get('crop'),
                    'location': session_data.get('location')
                }
            }), 200
        
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    
    @app.route('/api/chatbot/session', methods=['GET'])
    def get_session():
        """Get current chatbot session data"""
        session_data = session.get('chatbot_session', {})
        return jsonify({
            "session": session_data
        }), 200
    
    @app.route('/api/chatbot/session', methods=['DELETE'])
    def clear_session():
        """Clear chatbot session"""
        session.pop('chatbot_session', None)
        return jsonify({"success": True, "message": "Session cleared"}), 200
    
    @app.route('/api/chatbot/languages', methods=['GET'])
    def get_languages():
        """Get supported languages"""
        languages = [
            {'code': 'en', 'name': 'English'},
            {'code': 'hi', 'name': 'हिंदी (Hindi)'},
            {'code': 'te', 'name': 'తెలుగు (Telugu)'},
            {'code': 'ta', 'name': 'தமிழ் (Tamil)'},
            {'code': 'kn', 'name': 'ಕನ್ನಡ (Kannada)'},
            {'code': 'ml', 'name': 'മലയാളം (Malayalam)'},
            {'code': 'mr', 'name': 'मराठी (Marathi)'},
            {'code': 'pa', 'name': 'ਪੰਜਾਬੀ (Punjabi)'},
            {'code': 'gu', 'name': 'ગુજરાતી (Gujarati)'},
            {'code': 'bn', 'name': 'বাংলা (Bengali)'}
        ]
        return jsonify({"languages": languages}), 200

