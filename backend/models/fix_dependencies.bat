@echo off
echo ============================================
echo SENTINEL AI - Fixing dependency conflicts
echo ============================================

echo.
echo [1/3] Upgrading huggingface-hub (fixes CLIP/SAM/transformers)...
pip install "huggingface-hub>=0.23.0" --upgrade

echo.
echo [2/3] Upgrading transformers (fixes split_torch_state_dict error)...
pip install "transformers>=4.40.0" --upgrade

echo.
echo [3/3] Installing correct weapon model package...
pip install "huggingface-hub>=0.23.0" "ultralytics>=8.1.0" --upgrade

echo.
echo ============================================
echo Done! Now restart the backend:
echo   python main.py
echo ============================================
pause
