"""
Конвертер изображений в контурный рисунок.
Вариант 2: Tkinter (+ tkinterdnd2) + OpenCV + NumPy.

Автосохранение: при включённом чекбоксе результат перезаписывается в
OUTPUT_DIR/<имя_файла>_outline.png при каждом изменении параметров.
"""

import os
import sys
import time
import subprocess

import numpy as np
import cv2
import tkinter as tk
from tkinter import ttk, filedialog, colorchooser, messagebox

try:
    from tkinterdnd2 import DND_FILES, TkinterDnD
    HAS_DND = True
except Exception:
    HAS_DND = False

SUPPORTED = (".png", ".jpg", ".jpeg", ".bmp", ".webp", ".tif", ".tiff")


# --------------------------------------------------------------------------- #
class ConverterApp:
    def __init__(self, root: tk.Tk):
        self.root = root
        root.title("Image Converter — Tkinter + OpenCV")
        root.geometry("1020x700")
        root.minsize(820, 560)

        self.output_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")
        os.makedirs(self.output_dir, exist_ok=True)

        self.line_rgb = (25, 25, 25)     # цвет линий
        self.bg_rgb = (255, 255, 255)    # цвет фона

        self.src_bgr = None
        self.src_path = None
        self.result_bgr = None
        self.photo = None
        self._last_size = (0, 0)

        self._build_ui()
        self._setup_dnd()

    # ------------------------------------------------------------------ UI
    def _build_ui(self) -> None:
        main = ttk.Frame(self.root, padding=8)
        main.pack(fill="both", expand=True)

        right = ttk.Frame(main, width=330)
        right.pack(side="right", fill="y", padx=(8, 0))
        right.pack_propagate(False)

        left = ttk.Frame(main)
        left.pack(side="left", fill="both", expand=True)

        # ---------------- область предпросмотра ----------------
        self.preview = tk.Label(
            left,
            text="Перетащите изображение сюда\n\nили нажмите «Открыть…»",
            bg="#1e2026", fg="#8a93a6",
            font=("Segoe UI", 13), anchor="center", justify="center",
        )
        self.preview.pack(fill="both", expand=True)
        self.preview.bind("<Configure>", self._on_preview_resize)

        # ---------------- панель настроек ----------------
        ttk.Label(right, text="Настройки обводки",
                  font=("Segoe UI", 12, "bold")).pack(anchor="w", pady=(0, 6))

        self.var_thr1 = tk.IntVar(value=50)     # нижний порог Canny
        self.var_thr2 = tk.IntVar(value=150)    # верхний порог Canny
        self.var_thick = tk.IntVar(value=2)     # толщина линии
        self.var_blur = tk.IntVar(value=1)      # размытие

        self._add_scale(right, "Точность обводки (нижний порог)", self.var_thr1, 0, 255)
        self._add_scale(right, "Детализация (верхний порог)", self.var_thr2, 0, 255)
        self._add_scale(right, "Толщина линии, px", self.var_thick, 1, 15)
        self._add_scale(right, "Сглаживание (размытие)", self.var_blur, 0, 10)

        # -------- цвета --------
        ttk.Separator(right).pack(fill="x", pady=8)
        ttk.Label(right, text="Цвета", font=("Segoe UI", 10, "bold")).pack(anchor="w")

        colors = ttk.Frame(right)
        colors.pack(fill="x", pady=4)

        self.btn_line = tk.Button(colors, text="Цвет линий", width=14,
                                  command=self.pick_line_color)
        self.btn_line.grid(row=0, column=0, padx=2, pady=2)
        self.btn_bg = tk.Button(colors, text="Цвет фона", width=14,
                                command=self.pick_bg_color)
        self.btn_bg.grid(row=0, column=1, padx=2, pady=2)
        self._refresh_color_buttons()

        # -------- папка вывода --------
        ttk.Separator(right).pack(fill="x", pady=8)
        ttk.Label(right, text="Папка вывода", font=("Segoe UI", 10, "bold")).pack(anchor="w")

        dir_row = ttk.Frame(right)
        dir_row.pack(fill="x", pady=4)
        self.dir_var = tk.StringVar(value=self.output_dir)
        ttk.Entry(dir_row, textvariable=self.dir_var).pack(side="left", fill="x", expand=True)
        ttk.Button(dir_row, text="…", width=3, command=self.choose_dir).pack(side="left", padx=2)

        self.autosave = tk.BooleanVar(value=True)
        ttk.Checkbutton(right, text="Автосохранение в папку",
                        variable=self.autosave).pack(anchor="w", pady=4)

        # -------- кнопки действий --------
        ttk.Separator(right).pack(fill="x", pady=8)
        ttk.Button(right, text="Открыть изображение…",
                   command=self.open_dialog).pack(fill="x", pady=2)
        ttk.Button(right, text="Сохранить сейчас",
                   command=lambda: self.save(auto=False)).pack(fill="x", pady=2)
        ttk.Button(right, text="Открыть папку вывода",
                   command=lambda: self.open_folder(self.dir_var.get())).pack(fill="x", pady=2)

        # -------- лог --------
        ttk.Separator(right).pack(fill="x", pady=8)
        ttk.Label(right, text="Журнал", font=("Segoe UI", 10, "bold")).pack(anchor="w")
        self.log_box = tk.Text(right, height=7, wrap="word", state="disabled",
                               bg="#f4f5f7", relief="flat", font=("Consolas", 8))
        self.log_box.pack(fill="both", expand=True, pady=4)

        self.log("Готово к работе.")

    def _add_scale(self, parent, label, var, frm, to) -> None:
        frame = ttk.Frame(parent)
        frame.pack(fill="x", pady=3)
        ttk.Label(frame, text=label).pack(anchor="w")
        tk.Scale(frame, from_=frm, to=to, orient="horizontal", variable=var,
                 resolution=1, showvalue=True, length=290,
                 command=lambda _e: self.on_change()).pack(fill="x")

    # --------------------------------------------------------------- DnD
    def _setup_dnd(self) -> None:
        if HAS_DND:
            self.preview.drop_target_register(DND_FILES)
            self.preview.dnd_bind("<<Drop>>", self.on_drop)
            self.log("Drag&Drop активен.")
        else:
            self.preview.config(
                text="Drag&Drop недоступен\n(установите tkinterdnd2)\n\n"
                     "Используйте кнопку «Открыть…»"
            )
            self.log("tkinterdnd2 не найден — DnD отключён.")

    def on_drop(self, event) -> None:
        try:
            paths = self.root.tk.splitlist(event.data)
        except Exception:
            paths = [event.data]
        for p in paths:
            p = p.strip("{}")
            if os.path.isfile(p):
                self.load_image(p)

    # --------------------------------------------------------- обработка
    def open_dialog(self) -> None:
        path = filedialog.askopenfilename(
            title="Выберите изображение",
            filetypes=[("Изображения", "*.png *.jpg *.jpeg *.bmp *.webp *.tif *.tiff"),
                       ("Все файлы", "*.*")]
        )
        if path:
            self.load_image(path)

    def load_image(self, path: str) -> None:
        if not path.lower().endswith(SUPPORTED):
            self.log(f"Пропущен (формат): {os.path.basename(path)}")
            return
        try:
            buf = np.fromfile(path, dtype=np.uint8)          # поддержка unicode-путей
            img = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        except Exception as exc:
            self.log(f"Ошибка чтения: {exc}")
            return
        if img is None:
            messagebox.showerror("Ошибка", f"Не удалось открыть:\n{path}")
            return

        self.src_bgr = img
        self.src_path = path
        self.log(f"Загружено: {os.path.basename(path)}  ({img.shape[1]}×{img.shape[0]})")
        self.process_and_show()

    def _process(self) -> np.ndarray:
        """Конвертация BGR-изображения в контурный рисунок."""
        img = self.src_bgr
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        blur = int(self.var_blur.get())
        if blur >= 1:
            k = blur * 2 + 1
            gray = cv2.GaussianBlur(gray, (k, k), 0)

        t1, t2 = int(self.var_thr1.get()), int(self.var_thr2.get())
        if t2 < t1:
            t2 = t1
        edges = cv2.Canny(gray, t1, t2)

        thick = int(self.var_thick.get())
        if thick > 1:
            kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (thick, thick))
            edges = cv2.dilate(edges, kernel, iterations=1)

        h, w = edges.shape
        out = np.empty((h, w, 3), dtype=np.uint8)
        out[:] = self.bg_rgb[::-1]           # RGB -> BGR
        out[edges > 0] = self.line_rgb[::-1]
        return out

    def process_and_show(self) -> None:
        if self.src_bgr is None:
            return
        self.result_bgr = self._process()
        self._show(self.result_bgr)
        if self.autosave.get():
            self.save(auto=True)

    def on_change(self) -> None:
        """Вызывается при движении любого слайдера."""
        if self.src_bgr is not None:
            self.process_and_show()

    # ------------------------------------------------------- отображение
    def _show(self, bgr: np.ndarray) -> None:
        h, w = bgr.shape[:2]
        lw = max(self.preview.winfo_width(), 200)
        lh = max(self.preview.winfo_height(), 200)
        k = min(lw / w, lh / h, 1.0)
        disp = cv2.resize(bgr, (max(1, int(w * k)), max(1, int(h * k))),
                          interpolation=cv2.INTER_AREA) if k < 1.0 else bgr

        rgb = np.ascontiguousarray(cv2.cvtColor(disp, cv2.COLOR_BGR2RGB))
        hh, ww = rgb.shape[:2]
        ppm = b"P6\n%d %d\n255\n" % (ww, hh) + rgb.tobytes()
        self.photo = tk.PhotoImage(data=ppm)          # Tk понимает PPM из bytes
        self.preview.config(image=self.photo, text="")

    def _on_preview_resize(self, event) -> None:
        if self.result_bgr is None:
            return
        size = (event.width, event.height)
        if size == self._last_size:
            return
        self._last_size = size
        self._show(self.result_bgr)

    # ------------------------------------------------------------ цвета
    def _refresh_color_buttons(self) -> None:
        self.btn_line.config(bg=self._hex(self.line_rgb),
                             activebackground=self._hex(self.line_rgb))
        self.btn_bg.config(bg=self._hex(self.bg_rgb),
                           activebackground=self._hex(self.bg_rgb))

    @staticmethod
    def _hex(rgb) -> str:
        return "#%02x%02x%02x" % rgb

    def pick_line_color(self) -> None:
        res = colorchooser.askcolor(color=self._hex(self.line_rgb), title="Цвет линий")
        if res and res[0]:
            self.line_rgb = tuple(int(v) for v in res[0])
            self._refresh_color_buttons()
            self.on_change()

    def pick_bg_color(self) -> None:
        res = colorchooser.askcolor(color=self._hex(self.bg_rgb), title="Цвет фона")
        if res and res[0]:
            self.bg_rgb = tuple(int(v) for v in res[0])
            self._refresh_color_buttons()
            self.on_change()

    # ---------------------------------------------------------- вывод
    def choose_dir(self) -> None:
        path = filedialog.askdirectory(title="Папка для сохранения")
        if path:
            self.output_dir = path
            self.dir_var.set(path)
            self.log(f"Папка вывода: {path}")

    def save(self, auto: bool = False) -> None:
        if self.result_bgr is None:
            if not auto:
                self.log("Нечего сохранять.")
            return
        out_dir = self.dir_var.get() or self.output_dir
        try:
            os.makedirs(out_dir, exist_ok=True)
        except Exception as exc:
            self.log(f"Ошибка папки: {exc}")
            return

        base = os.path.splitext(os.path.basename(self.src_path))[0]
        name = f"{base}_outline.png" if auto else \
               f"{base}_outline_{time.strftime('%Y%m%d_%H%M%S')}.png"
        out_path = os.path.join(out_dir, name)

        ok, buf = cv2.imencode(".png", self.result_bgr)
        if not ok:
            self.log("Ошибка кодирования PNG.")
            return
        try:
            buf.tofile(out_path)                      # unicode-пути
        except Exception as exc:
            self.log(f"Ошибка записи: {exc}")
            return

        self.log(("Автосохранение → " if auto else "Сохранено → ") + name)

    def open_folder(self, path: str) -> None:
        try:
            if sys.platform.startswith("win"):
                os.startfile(path)                    # noqa
            elif sys.platform == "darwin":
                subprocess.Popen(["open", path])
            else:
                subprocess.Popen(["xdg-open", path])
        except Exception as exc:
            self.log(f"Не удалось открыть папку: {exc}")

    # ------------------------------------------------------------ лог
    def log(self, text: str) -> None:
        self.log_box.config(state="normal")
        self.log_box.insert("end", f"[{time.strftime('%H:%M:%S')}] {text}\n")
        self.log_box.see("end")
        self.log_box.config(state="disabled")


# --------------------------------------------------------------------------- #
def main() -> None:
    root = TkinterDnD.Tk() if HAS_DND else tk.Tk()
    try:
        ttk.Style().theme_use("vista" if sys.platform.startswith("win") else "clam")
    except Exception:
        pass
    ConverterApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()