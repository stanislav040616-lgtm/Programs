"""
Мини-RAG для поиска ответов в локальной книге через Ollama.

Файлы проекта:
    rag_mini.py   — эта программа
    book.md       — исходный текст книги (или другой текстовый файл UTF-8)
    chunks.json   — подготовленные фрагменты книги, создаётся командой index
    index.npy     — векторный индекс, создаётся командой index

Требования:
    Python 3.10+
    pip install numpy
    Установленная и запущенная Ollama

Модели Ollama:
    ollama pull bge-m3
    ollama pull qwen3:30b

Примеры:
    python rag_mini.py index book.md
    python rag_mini.py ask "Как автор объясняет ...?"
    python rag_mini.py "Как автор объясняет ...?"  # короткая форма запроса
"""

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np


# ---------------------------------------------------------------------------
# Настройки
# ---------------------------------------------------------------------------

OLLAMA = "http://localhost:11434"

EMBED_MODEL = "bge-m3"       # Модель для преобразования текста в векторы
CHAT_MODEL = "qwen3:30b"     # Модель для подготовки итогового ответа

SIZE = 200                  # Максимальный размер фрагмента в словах
STEP = 160                  # Шаг между фрагментами. Разница SIZE и STEP — перекрытие
TOP = 5                     # Сколько наиболее подходящих фрагментов передавать модели
EMBED_BATCH = 32            # Сколько фрагментов отправлять на создание эмбеддингов за раз

CHUNKS_FILE = Path("chunks.json")
INDEX_FILE = Path("index.npy")

PROMPT = """Ответь на вопрос только по фрагментам книги ниже.
Укажи том, часть и главу, если эта информация присутствует во фрагментах.
Не добавляй сведения, которых нет в найденных фрагментах.
Если во фрагментах ответа нет, прямо так и скажи.

Фрагменты книги:
{frags}

Вопрос: {q}
"""


# ---------------------------------------------------------------------------
# Работа с API Ollama
# ---------------------------------------------------------------------------

def post(path: str, body: dict) -> dict:
    """Отправляет POST-запрос к локальному API Ollama и возвращает JSON."""
    url = OLLAMA + path
    payload = json.dumps(body, ensure_ascii=False).encode("utf-8")

    request = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=3600) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        raise RuntimeError(
            f"Не удалось подключиться к Ollama ({url}). "
            "Проверьте, что Ollama установлена и запущена."
        ) from exc
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise RuntimeError("Ollama вернула некорректный JSON-ответ.") from exc


def embed(texts: list[str]) -> np.ndarray:
    """
    Преобразует список текстов в нормализованные векторы.
    Используется endpoint /api/embed. При нормализации длина каждого
    вектора становится равна 1, поэтому скалярное произведение двух
    векторов можно использовать как косинусное сходство.
    """
    if not texts:
        raise ValueError("Нельзя создать эмбеддинги для пустого списка.")

    result = post(
        "/api/embed",
        {
            "model": EMBED_MODEL,
            "input": texts,
        },
    )

    if "embeddings" not in result:
        raise RuntimeError(
            "В ответе Ollama отсутствует поле 'embeddings'. "
            f"Полученный ответ: {result}"
        )

    vectors = np.asarray(result["embeddings"], dtype=np.float32)

    if vectors.ndim != 2 or vectors.shape[0] != len(texts):
        raise RuntimeError("Ollama вернула эмбеддинги неожиданной формы.")

    # Защита от деления на ноль при нормализации.
    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return vectors / norms


# ---------------------------------------------------------------------------
# Разделение книги на фрагменты
# ---------------------------------------------------------------------------

def chunks(text: str) -> list[dict]:
    """
    Делит текст на небольшие фрагменты, сохраняя иерархию заголовков.

    Заголовки Markdown:
        #   — том или крупный раздел;
        ##  — часть;
        ### — глава.

    Адрес каждого фрагмента хранится отдельно, чтобы затем указать
    пользователю, откуда взята информация.
    """
    output = []
    headings = ["", "", ""]

    # Разделяем текст так, чтобы сами заголовки также остались в списке.
    blocks = re.split(r"^(#{1,3}\s+.*)$", text, flags=re.MULTILINE)

    for block in blocks:
        block = block.strip()
        if not block:
            continue

        heading_match = re.match(r"^(#{1,3})\s+(.*)$", block)

        if heading_match:
            level = len(heading_match.group(1)) - 1
            headings[level] = heading_match.group(2).strip()

            # При переходе на новый уровень очищаем вложенные заголовки.
            for deeper_level in range(level + 1, 3):
                headings[deeper_level] = ""
            continue

        words = block.split()

        # Формируем фрагменты с перекрытием, чтобы контекст на границах
        # соседних фрагментов не терялся.
        for start in range(0, len(words), STEP):
            part = words[start:start + SIZE]
            if not part:
                continue

            address_parts = [heading for heading in headings if heading]
            address = " / ".join(address_parts) or "Адрес в книге не указан"

            output.append({
                "addr": address,
                "text": " ".join(part),
            })

            # Последний фрагмент уже содержит конец блока.
            if start + SIZE >= len(words):
                break

    return output


# ---------------------------------------------------------------------------
# Построение и сохранение индекса
# ---------------------------------------------------------------------------

def index_book(path: Path) -> None:
    """Читает книгу, создаёт фрагменты и сохраняет их векторный индекс."""
    if not path.is_file():
        raise FileNotFoundError(f"Файл книги не найден: {path}")

    text = path.read_text(encoding="utf-8")
    book_chunks = chunks(text)

    if not book_chunks:
        raise RuntimeError(
            "Не удалось получить фрагменты. Проверьте, что файл содержит текст."
        )

    print(f"Подготовлено фрагментов: {len(book_chunks)}")
    print("Создание эмбеддингов. Это может занять некоторое время...")

    # Обрабатываем фрагменты партиями, чтобы не отправлять весь текст
    # одним большим запросом к Ollama.
    vector_batches = []
    for start in range(0, len(book_chunks), EMBED_BATCH):
        batch = book_chunks[start:start + EMBED_BATCH]
        batch_texts = [item["text"] for item in batch]
        vector_batches.append(embed(batch_texts))

        done = min(start + len(batch), len(book_chunks))
        print(f"\rОбработано: {done}/{len(book_chunks)}", end="", flush=True)

    print()
    vectors = np.vstack(vector_batches).astype(np.float32)

    # Сохраняем векторы и исходные фрагменты в отдельные файлы.
    np.save(INDEX_FILE, vectors)
    CHUNKS_FILE.write_text(
        json.dumps(book_chunks, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Готово. Фрагментов: {len(book_chunks)}")
    print(f"Размер индекса: {vectors.shape[0]} x {vectors.shape[1]}")
    print(f"Индекс сохранён в: {INDEX_FILE}")
    print(f"Фрагменты сохранены в: {CHUNKS_FILE}")


# ---------------------------------------------------------------------------
# Поиск и генерация ответа
# ---------------------------------------------------------------------------

def ask(question: str) -> str:
    """Находит подходящие фрагменты книги и формирует ответ через Ollama."""
    if not CHUNKS_FILE.is_file() or not INDEX_FILE.is_file():
        raise FileNotFoundError(
            "Индекс ещё не создан. Сначала выполните: "
            "python rag_mini.py index book.md"
        )

    book_chunks = json.loads(CHUNKS_FILE.read_text(encoding="utf-8"))
    vectors = np.load(INDEX_FILE)

    if len(book_chunks) != vectors.shape[0]:
        raise RuntimeError(
            "Количество фрагментов не совпадает с размером индекса. "
            "Пересоздайте индекс командой index."
        )

    # Создаём вектор вопроса и сравниваем его со всеми фрагментами.
    question_vector = embed([question])[0]
    scores = vectors @ question_vector

    # Выбираем TOP фрагментов с наибольшим косинусным сходством.
    top_indices = np.argsort(-scores)[:TOP]

    print("\nНаиболее подходящие фрагменты:")
    for number, chunk_index in enumerate(top_indices, start=1):
        print(
            f"{number}. сходство: {scores[chunk_index]:.3f} | "
            f"{book_chunks[chunk_index]['addr']}"
        )

    # Собираем найденные фрагменты вместе с адресами в книге.
    fragments = "\n\n".join(
        f"[{book_chunks[i]['addr']}]\n{book_chunks[i]['text']}"
        for i in top_indices
    )

    # Передаём модели только вопрос и найденные фрагменты.
    response = post(
        "/api/chat",
        {
            "model": CHAT_MODEL,
            "stream": False,
            "think": False,
            "messages": [
                {
                    "role": "user",
                    "content": PROMPT.format(frags=fragments, q=question),
                }
            ],
            "options": {
                "temperature": 0.1,
            },
        },
    )

    if "message" not in response or "content" not in response["message"]:
        raise RuntimeError(f"Неожиданный ответ Ollama: {response}")

    answer = response["message"]["content"].strip()

    # На случай, если модель всё же вернула служебный блок размышлений.
    if "</think>" in answer:
        answer = answer.rsplit("</think>", 1)[-1].strip()

    return answer


# ---------------------------------------------------------------------------
# Командная строка
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(
        description="Поиск ответов по локальной книге с помощью Ollama (RAG)."
    )

    subparsers = parser.add_subparsers(dest="command")

    index_parser = subparsers.add_parser(
        "index",
        help="Создать фрагменты книги и векторный индекс.",
    )
    index_parser.add_argument(
        "file",
        type=Path,
        help="Путь к текстовому файлу книги в кодировке UTF-8.",
    )

    ask_parser = subparsers.add_parser(
        "ask",
        help="Задать вопрос по уже проиндексированной книге.",
    )
    ask_parser.add_argument(
        "question",
        nargs="+",
        help="Текст вопроса.",
    )

    # Поддерживаем и короткую форму: python rag_mini.py "Ваш вопрос".
    parser.add_argument(
        "direct_question",
        nargs="*",
        help=argparse.SUPPRESS,
    )

    args = parser.parse_args()

    if args.command == "index":
        index_book(args.file)
    elif args.command == "ask":
        question = " ".join(args.question)
        print("\nОтвет:\n")
        print(ask(question))
    elif args.direct_question:
        question = " ".join(args.direct_question)
        print("\nОтвет:\n")
        print(ask(question))
    else:
        parser.print_help()


if __name__ == "__main__":
    try:
        main()
    except (FileNotFoundError, RuntimeError, ValueError) as error:
        print(f"\nОшибка: {error}", file=sys.stderr)
        sys.exit(1)
    except KeyboardInterrupt:
        print("\nРабота прервана пользователем.", file=sys.stderr)
        sys.exit(130)
