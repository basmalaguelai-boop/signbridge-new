# models/

This folder is empty on purpose. The weights are not committed: `scripts/install_models.py`
downloads them from the exact commits recorded in `app/registry.py`, and
`scripts/verify_models.py` proves they load before the service serves anything.

What ends up here:

```
models/
├── manifest.json              written by install_models.py: repo, revision, sha256 per file
├── verification.json          written by verify_models.py: what loaded, what did not
├── isolated/                  TGCN checkpoint + config.ini + its architecture files
│   └── labels.json            OPTIONAL: class -> word names, if you are licensed to use them
├── fingerspell/               model.tflite
└── translate/
    ├── adapter/               the LoRA adapter (adapter_model.safetensors, adapter_config.json)
    └── base/                  Qwen3-VL-2B-Instruct, downloaded once
```

`labels.json` is optional and never guessed. Without it the isolated-word and
handshape models still run and still report their scores, but they report class
indices instead of words, because neither repository publishes its label order.
