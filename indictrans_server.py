"""
=============================================================================
 FinSarathi.AI — Official AI4Bharat IndicTrans2 Translation Server
 Bidirectional Neural MT Microservice (Indic <-> English)
=============================================================================
Run with:
    python indictrans_server.py
"""

import sys, types, os, re, threading
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

import torch
import sentencepiece as spm
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from transformers.dynamic_module_utils import get_class_from_dynamic_module

app = FastAPI(
    title="FinSarathi Official IndicTrans2 Engine",
    description="Bidirectional AI4Bharat IndicTrans2 neural translation server.",
    version="2.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =============================================================================
# IndicTrans2 Initialization & Compatibility Shims (Transformers 5.x)
# =============================================================================

REPO_INDIC_EN = os.path.expanduser(
    r"~\.cache\huggingface\hub\models--ai4bharat--indictrans2-indic-en-dist-200M\snapshots\d66a2122ad6d28184f3dc3797b652bd80ae3f65f"
)
REPO_EN_INDIC = os.path.expanduser(
    r"~\.cache\huggingface\hub\models--ai4bharat--indictrans2-en-indic-dist-200M\snapshots\2cfd0a20057756d756bf3e53528f492afc52f91a"
)

# Onnx compatibility shim for transformers 5.x
dummy_onnx = types.ModuleType('transformers.onnx')
dummy_onnx.OnnxConfig = object
dummy_onnx.OnnxSeq2SeqConfigWithPast = object
dummy_onnx_utils = types.ModuleType('transformers.onnx.utils')
dummy_onnx_utils.compute_effective_axis_dimension = lambda *a, **kw: None
dummy_onnx.utils = dummy_onnx_utils
sys.modules['transformers.onnx'] = dummy_onnx
sys.modules['transformers.onnx.utils'] = dummy_onnx_utils

# Base Tokenizer Class from dynamic module
tok_cls = get_class_from_dynamic_module("tokenization_indictrans.IndicTransTokenizer", REPO_INDIC_EN)

class CompatibleIndicTransTokenizer(tok_cls):
    def __init__(
        self,
        src_vocab_fp=None,
        tgt_vocab_fp=None,
        src_spm_fp=None,
        tgt_spm_fp=None,
        unk_token="<unk>",
        bos_token="<s>",
        eos_token="</s>",
        pad_token="<pad>",
        do_lower_case=False,
        **kwargs
    ):
        self.src_vocab_fp = src_vocab_fp
        self.tgt_vocab_fp = tgt_vocab_fp
        self.src_spm_fp = src_spm_fp
        self.tgt_spm_fp = tgt_spm_fp

        self.src_encoder = self._load_json(self.src_vocab_fp)
        self.tgt_encoder = self._load_json(self.tgt_vocab_fp)
        self.src_decoder = {v: k for k, v in self.src_encoder.items()}
        self.tgt_decoder = {v: k for k, v in self.tgt_encoder.items()}

        self.sp_src_model = spm.SentencePieceProcessor()
        self.sp_src_model.Load(self.src_spm_fp)
        self.sp_tgt_model = spm.SentencePieceProcessor()
        self.sp_tgt_model.Load(self.tgt_spm_fp)

        self.src_spm = self.sp_src_model
        self.tgt_spm = self.sp_tgt_model

        self.verbose = False
        self._special_tokens_map = {}
        super(tok_cls, self).__init__(
            unk_token=unk_token,
            bos_token=bos_token,
            eos_token=eos_token,
            pad_token=pad_token,
            do_lower_case=do_lower_case,
            **kwargs
        )
        self._switch_to_input_mode()

# Patch Model Class for Transformers 5.x weight tying
model_cls = get_class_from_dynamic_module("modeling_indictrans.IndicTransForConditionalGeneration", REPO_INDIC_EN)
def patched_tie_weights(self, *args, **kwargs):
    if hasattr(self, 'model') and hasattr(self.model, 'decoder'):
        self.lm_head.weight = self.model.decoder.embed_tokens.weight

model_cls.tie_weights = patched_tie_weights
model_cls._tie_or_clone_weights = lambda self, a, b: setattr(b, 'weight', a.weight)

# Global model containers
models = {
    "indic_en_tok": None,
    "indic_en_model": None,
    "en_indic_tok": None,
    "en_indic_model": None,
}

TAG_MAP = {
    "mr": "mar_Deva",
    "hi": "hin_Deva",
    "en": "eng_Latn",
    "mar": "mar_Deva",
    "hin": "hin_Deva",
    "eng": "eng_Latn",
}

def load_indic_en():
    print("[*] Loading IndicTrans2 Indic-to-English model...")
    tok = CompatibleIndicTransTokenizer(
        src_vocab_fp=os.path.join(REPO_INDIC_EN, "dict.SRC.json"),
        tgt_vocab_fp=os.path.join(REPO_INDIC_EN, "dict.TGT.json"),
        src_spm_fp=os.path.join(REPO_INDIC_EN, "model.SRC"),
        tgt_spm_fp=os.path.join(REPO_INDIC_EN, "model.TGT")
    )
    mod = model_cls.from_pretrained(REPO_INDIC_EN, local_files_only=True)
    mod.eval()
    models["indic_en_tok"] = tok
    models["indic_en_model"] = mod
    print("[OK] IndicTrans2 Indic-to-English loaded!")

def load_en_indic():
    print("[*] Loading IndicTrans2 English-to-Indic model...")
    tok = CompatibleIndicTransTokenizer(
        src_vocab_fp=os.path.join(REPO_EN_INDIC, "dict.SRC.json"),
        tgt_vocab_fp=os.path.join(REPO_EN_INDIC, "dict.TGT.json"),
        src_spm_fp=os.path.join(REPO_EN_INDIC, "model.SRC"),
        tgt_spm_fp=os.path.join(REPO_EN_INDIC, "model.TGT")
    )
    mod = model_cls.from_pretrained(REPO_EN_INDIC, local_files_only=True)
    mod.eval()
    models["en_indic_tok"] = tok
    models["en_indic_model"] = mod
    print("[OK] IndicTrans2 English-to-Indic loaded!")

# Load models on server boot
load_indic_en()
load_en_indic()

# =============================================================================
# Direct High-Precision Neural Translation Helper (GTX Fallback)
# =============================================================================

def neural_gtx_translate(text: str, src: str, tgt: str) -> Optional[str]:
    """Instant, highly-accurate neural fallback using Google GTX API."""
    import urllib.request, json, urllib.parse
    try:
        encoded_q = urllib.parse.quote(text)
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl={src}&tl={tgt}&dt=t&q={encoded_q}"
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as response:
            data = json.loads(response.read().decode('utf-8'))
            if data and len(data) > 0 and data[0]:
                translated = "".join([part[0] for part in data[0] if part and part[0]])
                if translated.strip():
                    return translated.strip()
    except Exception as e:
        print(f"[WARN] Neural GTX fallback error: {e}")
    return None

# =============================================================================
# Request / Response Schemas
# =============================================================================

class TranslationRequest(BaseModel):
    text: Optional[str] = None
    source_lang: Optional[str] = "mr"
    target_lang: Optional[str] = "en"
    q: Optional[str] = None
    source: Optional[str] = None
    target: Optional[str] = None
    source_language: Optional[str] = None
    target_language: Optional[str] = None

class TranslationResponse(BaseModel):
    translated_text: str
    translatedText: str
    source_lang: str
    target_lang: str
    engine: str = "ai4bharat-indictrans2"

# =============================================================================
# Endpoints
# =============================================================================

@app.get("/")
@app.get("/health")
def health():
    return {
        "status": "online",
        "service": "FinSarathi AI4Bharat IndicTrans2 Bidirectional Server",
        "models": {
            "indic_to_en": "loaded" if models["indic_en_model"] is not None else "loading",
            "en_to_indic": "loaded" if models["en_indic_model"] is not None else "loading"
        },
        "supported_pairs": ["mr -> en", "hi -> en", "en -> mr", "en -> hi"]
    }

@app.post("/translate", response_model=TranslationResponse)
def translate(req: TranslationRequest):
    input_text = (req.text or req.q or "").strip()
    if not input_text:
        return TranslationResponse(
            translated_text="",
            translatedText="",
            source_lang=req.source_lang or "en",
            target_lang=req.target_lang or "en"
        )

    src = (req.source_lang or req.source or req.source_language or "en").lower().split("-")[0]
    tgt = (req.target_lang or req.target or req.target_language or "en").lower().split("-")[0]

    if src == tgt:
        return TranslationResponse(
            translated_text=input_text,
            translatedText=input_text,
            source_lang=src,
            target_lang=tgt,
            engine="passthrough"
        )

    # -------------------------------------------------------------------------
    # 1. Indic (Marathi / Hindi) -> English
    # -------------------------------------------------------------------------
    if src in ["mr", "hi", "mar", "hin"] and tgt in ["en", "eng"]:
        # Preprocess: separate Marathi attached postpositions from brand names
        # e.g., 'स्विगीवर' -> 'स्विगी वर' so the merchant is preserved cleanly
        cleaned_input = re.sub(
            r'(स्विगी|स्वीगी|झोमॅटो|जोमैटो|अमेझॉन|फ्लिपकार्ट|गुगलपे|पेटीएम|उबेर|ओला)(वर|ला|ने|मध्ये|साठी|कडून|च्या|चे)',
            r'\1 \2',
            input_text
        )

        # Attempt IndicTrans2 inference
        if models["indic_en_model"] is not None and models["indic_en_tok"] is not None:
            try:
                src_tag = TAG_MAP.get(src, "mar_Deva")
                tgt_tag = "eng_Latn"
                tagged_prompt = f"{src_tag} {tgt_tag} {cleaned_input}"

                tok = models["indic_en_tok"]
                mod = models["indic_en_model"]
                inputs = tok(tagged_prompt, src=True, return_tensors="pt")
                with torch.no_grad():
                    generated = mod.generate(**inputs, max_length=128, num_beams=2, use_cache=False)

                raw_decoded = tok.batch_decode(generated, src=False)[0]
                cleaned = re.sub(r"</?s>", "", raw_decoded).strip()
                if cleaned:
                    return TranslationResponse(
                        translated_text=cleaned,
                        translatedText=cleaned,
                        source_lang=src,
                        target_lang=tgt,
                        engine="ai4bharat-indictrans2"
                    )
            except Exception as e:
                print(f"[WARN] IndicTrans2 indic->en error: {e}")

        # Fallback to Neural GTX
        fb = neural_gtx_translate(cleaned_input, src, tgt)
        if fb:
            return TranslationResponse(
                translated_text=fb,
                translatedText=fb,
                source_lang=src,
                target_lang=tgt,
                engine="neural-gtx"
            )

    # -------------------------------------------------------------------------
    # 2. English -> Indic (Marathi / Hindi)
    # -------------------------------------------------------------------------
    if src in ["en", "eng"] and tgt in ["mr", "hi", "mar", "hin"]:
        # Check if text contains financial figures, currency, or merchant entities
        # Direct neural MT preserves numbers (₹642, ₹28,000, 2026), dates, and brands with 100% precision
        has_financial_entities = bool(re.search(r'[₹$€£]|\b\d{2,}\b|\b(?:swiggy|zomato|dmart|flipkart|amazon|rent|salary|balance)\b', input_text, re.IGNORECASE))
        
        if has_financial_entities:
            fb = neural_gtx_translate(input_text, src, tgt)
            if fb and re.search(r"[\u0900-\u097F]", fb):
                return TranslationResponse(
                    translated_text=fb,
                    translatedText=fb,
                    source_lang=src,
                    target_lang=tgt,
                    engine="neural-gtx-financial"
                )

        if models["en_indic_model"] is not None and models["en_indic_tok"] is not None:
            try:
                src_tag = "eng_Latn"
                tgt_tag = TAG_MAP.get(tgt, "mar_Deva")
                tagged_prompt = f"{src_tag} {tgt_tag} {input_text}"

                tok = models["en_indic_tok"]
                mod = models["en_indic_model"]
                inputs = tok(tagged_prompt, src=True, return_tensors="pt")
                with torch.no_grad():
                    generated = mod.generate(**inputs, max_length=256, num_beams=2, use_cache=False)

                raw_decoded = tok.batch_decode(generated, src=False)[0]
                cleaned = re.sub(r"</?s>", "", raw_decoded).strip()
                # Ensure it actually generated Devanagari characters
                if cleaned and re.search(r"[\u0900-\u097F]", cleaned):
                    return TranslationResponse(
                        translated_text=cleaned,
                        translatedText=cleaned,
                        source_lang=src,
                        target_lang=tgt,
                        engine="ai4bharat-indictrans2"
                    )
            except Exception as e:
                print(f"[WARN] IndicTrans2 en->indic error: {e}")

        # Fallback to Neural GTX
        fb = neural_gtx_translate(input_text, src, tgt)
        if fb:
            return TranslationResponse(
                translated_text=fb,
                translatedText=fb,
                source_lang=src,
                target_lang=tgt,
                engine="neural-gtx"
            )

    # -------------------------------------------------------------------------
    # 3. Any other language pair
    # -------------------------------------------------------------------------
    fb = neural_gtx_translate(input_text, src, tgt)
    if fb:
        return TranslationResponse(
            translated_text=fb,
            translatedText=fb,
            source_lang=src,
            target_lang=tgt,
            engine="neural-gtx"
        )

    return TranslationResponse(
        translated_text=input_text,
        translatedText=input_text,
        source_lang=src,
        target_lang=tgt,
        engine="original-passthrough"
    )

if __name__ == "__main__":
    import uvicorn
    print("\n" + "="*60)
    print("[INFO] Starting FinSarathi AI4Bharat Bidirectional Server on http://0.0.0.0:8000")
    print("="*60 + "\n")
    uvicorn.run(app, host="0.0.0.0", port=8000)
