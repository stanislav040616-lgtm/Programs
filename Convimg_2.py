# -*- coding: utf-8 -*-
"""
Конвертер изображений в контурный рисунок.
Вариант 1: Pygame (окно + Drag&Drop) + Pillow + NumPy.

Автосохранение: при каждом drop и при каждом изменении настроек
результат перезаписывается в OUTPUT_DIR/<имя_файла>_outline.png
"""

import os
import sys
import time
import subprocess

import numpy as np
import pygame
from PIL import Image, ImageFilter, ImageOps

# --------------------------------------------------------------------------- #
# Настройки путей
# --------------------------------------------------------------------------- #
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
SUPPORTED = (".png", ".jpg", ".jpeg", ".bmp", ".webp", ".tif", ".tiff")

COLOR_PRESETS = [
    ("Чёрный по белому",   (25, 25, 25),    (255, 255, 255)),
    ("Белый по чёрному",   (245, 245, 245), (15, 15, 15)),
    ("Синий по белому",    (20, 60, 200),   (255, 255, 255)),
    ("Красный по белому",  (200, 30, 30),   (255, 255, 255)),
    ("Зелёный по чёрному", (0, 255, 120),   (10, 10, 10)),
    ("Сепия",              (90, 60, 30),    (245, 235, 215)),
]


class Settings:
    """Все параметры конвертации."""

    def __init__(self):
        self.threshold = 45     # точность обводки: 0..255 (меньше = больше линий)
        self.thickness = 3      # толщина линии в пикселях (нечётное)
        self.blur = 1.0         # размытие перед детекцией (0 = выключено)
        self.preset = 0         # индекс COLOR_PRESETS


# --------------------------------------------------------------------------- #
# Обработка изображения
# --------------------------------------------------------------------------- #
def process_image(img: Image.Image, s: Settings) -> Image.Image:
    """Возвращает контурную версию изображения с заданными параметрами."""
    _, line_color, bg_color = COLOR_PRESETS[s.preset]

    gray = ImageOps.grayscale(img)
    if s.blur > 0:
        gray = gray.filter(ImageFilter.GaussianBlur(s.blur))

    edges = gray.filter(ImageFilter.FIND_EDGES)
    arr = np.asarray(edges, dtype=np.uint8)

    # бинарная маска контуров
    mask = Image.fromarray(((arr > s.threshold) * 255).astype(np.uint8), "L")

    # утолщение линий
    if s.thickness > 1:
        size = s.thickness if s.thickness % 2 else s.thickness + 1
        size = max(3, size)
        mask = mask.filter(ImageFilter.MaxFilter(size))

    bg = Image.new("RGB", img.size, bg_color)
    fg = Image.new("RGB", img.size, line_color)
    return Image.composite(fg, bg, mask)


def output_path_for(src_path: str) -> str:
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    base = os.path.splitext(os.path.basename(src_path))[0]
    return os.path.join(OUTPUT_DIR, f"{base}_outline.png")


def open_folder(path: str) -> None:
    try:
        if sys.platform.startswith("win"):
            os.startfile(path)                       # noqa
        elif sys.platform == "darwin":
            subprocess.Popen(["open", path])
        else:
            subprocess.Popen(["xdg-open", path])
    except Exception as exc:
        print("Не удалось открыть папку:", exc)


def pil_to_surface(im: Image.Image) -> pygame.Surface:
    data, size = im.tobytes(), im.size
    try:
        return pygame.image.frombytes(data, size, "RGB")
    except AttributeError:                            # pygame 1.x
        return pygame.image.fromstring(data, size, "RGB")


# --------------------------------------------------------------------------- #
# Основное приложение
# --------------------------------------------------------------------------- #
def main() -> None:
    pygame.init()
    W, H = 980, 730
    screen = pygame.display.set_mode((W, H))
    pygame.display.set_caption("Image Converter — Drag & Drop (Pygame + PIL)")
    clock = pygame.time.Clock()

    font = pygame.font.SysFont("consolas", 15)
    font_bold = pygame.font.SysFont("consolas", 17, bold=True)
    font_big = pygame.font.SysFont("consolas", 20, bold=True)

    settings = Settings()

    src_img = None
    result_img = None
    preview = None
    current_out = None
    status = "Перетащите изображение в окно"

    PREVIEW_RECT = pygame.Rect(16, 16, 640, H - 32)
    PANEL_RECT = pygame.Rect(672, 16, W - 688, H - 32)

    # ------------------------------------------------------------------ #
    def build_preview() -> None:
        """Масштабирует результат под область предпросмотра."""
        nonlocal preview
        if result_img is None:
            preview = None
            return
        w, h = result_img.size
        k = min((PREVIEW_RECT.w - 20) / w, (PREVIEW_RECT.h - 20) / h, 1.0)
        small = result_img.resize((int(w * k), int(h * k)), Image.LANCZOS) if k < 1 else result_img
        preview = pil_to_surface(small)

    def refresh() -> None:
        """Пересчёт + автосохранение (перезапись того же файла)."""
        nonlocal result_img, status
        if src_img is None:
            return
        result_img = process_image(src_img, settings)
        build_preview()
        if current_out:
            try:
                result_img.save(current_out)
                status = f"Автосохранение → {os.path.basename(current_out)}"
            except Exception as exc:
                status = f"Ошибка сохранения: {exc}"

    def load_dropped(path: str) -> None:
        nonlocal src_img, current_out, status
        if not path.lower().endswith(SUPPORTED):
            status = "Формат не поддерживается"
            return
        try:
            src_img = Image.open(path).convert("RGB")
        except Exception as exc:
            status = f"Ошибка открытия: {exc}"
            return
        current_out = output_path_for(path)
        status = f"Загружено: {os.path.basename(path)}"
        refresh()

    def save_manual() -> None:
        nonlocal status
        if result_img is None or not current_out:
            status = "Нет изображения для сохранения"
            return
        try:
            result_img.save(current_out)
            status = f"Сохранено: {os.path.basename(current_out)}"
        except Exception as exc:
            status = f"Ошибка: {exc}"

    # ------------------------------------------------------------------ #
    # Отрисовка панели настроек
    # ------------------------------------------------------------------ #
    def draw_panel() -> None:
        pygame.draw.rect(screen, (36, 40, 50), PANEL_RECT, border_radius=10)

        x = PANEL_RECT.x + 16
        y = PANEL_RECT.y + 14
        line_h = 24

        def text(s, color=(210, 216, 228), f=font, dy=line_h):
            nonlocal y
            screen.blit(f.render(s, True, color), (x, y))
            y += dy

        text("НАСТРОЙКИ ОБВОДКИ", (120, 200, 255), font_bold, 30)
        text(f"Точность (порог): {settings.threshold}")
        text(f"Толщина линии:    {settings.thickness} px")
        text(f"Размытие:         {settings.blur:.1f}")
        text(f"Схема: {COLOR_PRESETS[settings.preset][0]}")

        # цветовые плашки
        _, lc, bc = COLOR_PRESETS[settings.preset]
        pygame.draw.rect(screen, bc, (x, y, 40, 22), border_radius=4)
        pygame.draw.rect(screen, lc, (x + 50, y, 40, 22), border_radius=4)
        pygame.draw.rect(screen, (90, 96, 110), (x, y, 40, 22), 1, border_radius=4)
        pygame.draw.rect(screen, (90, 96, 110), (x + 50, y, 40, 22), 1, border_radius=4)
        y += 38

        text("УПРАВЛЕНИЕ", (120, 200, 255), font_bold, 30)
        for s in ("↑ / ↓   точность",
                  "← / →   толщина",
                  "+ / -   размытие",
                  "C       цветовая схема",
                  "S       сохранить сейчас",
                  "R       пересчитать",
                  "O       открыть папку",
                  "ESC     выход"):
            text(s, (170, 178, 195), font, 22)

        y += 6
        text("ПАПКА ВЫВОДА", (120, 200, 255), font_bold, 28)
        text(OUTPUT_DIR, (140, 148, 165), font, 20)

    # ------------------------------------------------------------------ #
    running = True
    while running:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False

            elif event.type == pygame.DROPFILE:          # drag & drop
                load_dropped(event.file)

            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    running = False
                elif event.key == pygame.K_UP:
                    settings.threshold = min(255, settings.threshold + 5); refresh()
                elif event.key == pygame.K_DOWN:
                    settings.threshold = max(0, settings.threshold - 5); refresh()
                elif event.key == pygame.K_RIGHT:
                    settings.thickness = min(21, settings.thickness + 2); refresh()
                elif event.key == pygame.K_LEFT:
                    settings.thickness = max(1, settings.thickness - 2); refresh()
                elif event.key in (pygame.K_EQUALS, pygame.K_PLUS, pygame.K_KP_PLUS):
                    settings.blur = min(10.0, settings.blur + 0.5); refresh()
                elif event.key in (pygame.K_MINUS, pygame.K_KP_MINUS):
                    settings.blur = max(0.0, settings.blur - 0.5); refresh()
                elif event.key == pygame.K_c:
                    settings.preset = (settings.preset + 1) % len(COLOR_PRESETS); refresh()
                elif event.key == pygame.K_s:
                    save_manual()
                elif event.key == pygame.K_r:
                    refresh()
                elif event.key == pygame.K_o:
                    open_folder(OUTPUT_DIR)

        # ------------------------- отрисовка -------------------------- #
        screen.fill((24, 26, 32))

        pygame.draw.rect(screen, (18, 20, 25), PREVIEW_RECT, border_radius=10)
        pygame.draw.rect(screen, (52, 58, 72), PREVIEW_RECT, 1, border_radius=10)

        if preview is not None:
            px = PREVIEW_RECT.x + (PREVIEW_RECT.w - preview.get_width()) // 2
            py = PREVIEW_RECT.y + (PREVIEW_RECT.h - preview.get_height()) // 2
            screen.blit(preview, (px, py))
        else:
            hint = font_big.render("Перетащите изображение в окно", True, (110, 120, 145))
            sub = font.render("PNG / JPG / BMP / WEBP / TIFF", True, (80, 88, 108))
            screen.blit(hint, (PREVIEW_RECT.centerx - hint.get_width() // 2,
                               PREVIEW_RECT.centery - 20))
            screen.blit(sub, (PREVIEW_RECT.centerx - sub.get_width() // 2,
                              PREVIEW_RECT.centery + 10))

        draw_panel()

        bar = pygame.Rect(0, H - 26, W, 26)
        pygame.draw.rect(screen, (16, 18, 22), bar)
        screen.blit(font.render(status, True, (150, 200, 160)), (10, H - 22))

        pygame.display.flip()
        clock.tick(60)

    pygame.quit()


if __name__ == "__main__":
    main()