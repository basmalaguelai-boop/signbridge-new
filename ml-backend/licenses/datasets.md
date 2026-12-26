# Dataset licences

Read this before importing anything. Every dataset SignBridge can ingest is
**research or non-commercial**, and several forbid redistribution entirely.

The ingestion script enforces the first column: nothing runs until you pass
`--accept-license <id>` for that dataset, and each acceptance is written to
`data/licenses.lock.json` with a timestamp.

Licences change. Confirm the current text at the source before you rely on this
table — it is a summary, not legal advice.

| Dataset | Licence (verify at source) | Commercial use | Redistribute clips | What it is |
| --- | --- | --- | --- | --- |
| [ASL Citizen](https://github.com/microsoft/ASL-citizen-code) | Microsoft Research License (MSR-LA) | No | No | ~83k isolated sign clips, 2,731 signs, 52 signers. **The main isolated-sign training set.** |
| [WLASL](https://github.com/dxli94/WLASL) | Academic / research licence on the annotations | No | No (videos are third-party YouTube links) | 2,000 signs, ~21k clips. Isolated signs; some classes have very few examples. |
| [How2Sign](https://how2sign.github.io/) | CC BY-NC 4.0 | No | Yes, with attribution | ~80 hours of continuous ASL with English transcripts. **Translation data, not gloss data.** |
| [OpenASL](https://github.com/chevalierNoir/OpenASL) | CC BY 4.0 annotations; source videos are not | Check per component | Annotations yes, videos no | ~288 hours of continuous ASL with English translations, split by signer. Translation data. |
| [ASL-LEX 2.0](https://asl-lex.org/download.html) | CC BY-NC 4.0 | No | Yes, with attribution | Lexical database: 2,723 signs with phonology, frequency, iconicity. **No video — vocabulary metadata only.** |
| [Google ASL Fingerspelling](https://www.kaggle.com/competitions/asl-fingerspelling/data) | Kaggle competition rules | No | No | Fingerspelled sequences with character annotations. Trains the fingerspelling head. |
| [ASL STEM Wiki](https://www.microsoft.com/en-us/download/details.aspx?id=106253) | Microsoft Research License | No | No | ~3,000 technical STEM signs, 50 signers. Useful for coverage; small for training. |

## What that means for shipping

* **Training locally, for research or a non-commercial deployment:** permitted
  under each licence, as long as you keep the data private and attribute it.
* **Training and then selling the result:** not permitted by ASL Citizen, WLASL,
  How2Sign, ASL-LEX, the Fingerspelling competition or ASL STEM Wiki without
  written permission from the rights holder. Derived weights are not a way
  around the data licence.
* **Redistributing the data:** forbidden for ASL Citizen, WLASL, the Google
  Fingerspelling data and ASL STEM Wiki. Keep downloaded data out of this
  repository and out of any image you publish.
* **Landmarks are derived data.** Extracting features does not strip the
  licence. Treat `data/landmarks/` with the same terms as the videos it came
  from.

## Other things worth knowing

* WLASL's videos come from YouTube. Downloading them may breach YouTube's terms
  and the uploaders' rights, separately from WLASL's own licence. Many WLASL
  clips are no longer available.
* ASL Citizen and WLASL annotate **isolated signs**. Neither contains connected
  signing, so a model trained only on them will not learn sentence-level flow.
* How2Sign and OpenASL have transcripts but **no glosses**, so they cannot train
  a CTC aligner. They are for translation and for evaluating meaning
  preservation.
* Signers vary enormously. Always split by signer — `prepare_datasets.py` does
  this and will move a clip to the test split if its signer is already there.
