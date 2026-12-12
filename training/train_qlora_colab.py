"""
MedRAG+ QLoRA Fine-Tuning Script (run on Google Colab T4 GPU / CUDA GPU)
Trains a LoRA adapter on training/medrag_finetune_train.jsonl and exports GGUF for Ollama.

Install dependencies in Colab first:
  pip install "unsloth[colab-new] @ git+https://github.com/unslothai/unsloth.git"
  pip install --no-deps trl peft accelerate bitsandbytes
"""

from datasets import load_dataset
from trl import SFTTrainer
from transformers import TrainingArguments
from unsloth import FastLanguageModel

MODEL_NAME = "unsloth/Llama-3.2-3B-Instruct-bnb-4bit"
MAX_SEQ_LENGTH = 1024

model, tokenizer = FastLanguageModel.from_pretrained(
    model_name=MODEL_NAME,
    max_seq_length=MAX_SEQ_LENGTH,
    load_in_4bit=True,
)

model = FastLanguageModel.get_peft_model(
    model,
    r=16,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    lora_alpha=16,
    lora_dropout=0,
    bias="none",
)

dataset = load_dataset(
    "json",
    data_files={
        "train": "training/medrag_finetune_train.jsonl",
        "validation": "training/medrag_finetune_val.jsonl",
    },
)

def format_chat(example):
    return {
        "text": tokenizer.apply_chat_template(
            example["messages"], tokenize=False, add_generation_prompt=False
        )
    }

dataset = dataset.map(format_chat)

trainer = SFTTrainer(
    model=model,
    tokenizer=tokenizer,
    train_dataset=dataset["train"],
    eval_dataset=dataset["validation"],
    dataset_text_field="text",
    max_seq_length=MAX_SEQ_LENGTH,
    args=TrainingArguments(
        per_device_train_batch_size=2,
        gradient_accumulation_steps=4,
        warmup_steps=20,
        num_train_epochs=1,
        learning_rate=2e-4,
        fp16=True,
        logging_steps=25,
        eval_strategy="steps",
        eval_steps=100,
        output_dir="medrag_lora_out",
    ),
)

trainer.train()

# Export merged 4-bit GGUF for local Ollama
model.save_pretrained_gguf("medrag_gguf", tokenizer, quantization_method="q4_k_m")
print("Done! Copy medrag_gguf/*.gguf back to your PC and run:")
print("  ollama create medrag-llm -f Modelfile")
