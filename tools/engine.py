# Run after npm install tesseract.js-core@6.0.0 @tesseract.js-data/eng@1.0.0
import base64,gzip,json,sys
from pathlib import Path
deps=Path(sys.argv[1] if len(sys.argv)>1 else 'node_modules')
src=(deps/'tesseract.js-core/tesseract-core-lstm.wasm.js').read_text()
eng=base64.b64encode(gzip.decompress((deps/'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz').read_bytes())).decode()
Path('assets/engine.js').write_text('window.receiptEngine='+json.dumps(src+'\nconst english="'+eng+'";\n'+Path('tools/worker.js').read_text()))
