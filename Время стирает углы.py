import pygame
import sys
import math

pygame.init()
WIDTH, HEIGHT = 800, 600
screen = pygame.display.set_mode((WIDTH, HEIGHT))
pygame.display.set_caption("Время стирает углы")
clock = pygame.time.Clock()

# Цвета
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
RED = (255, 0, 0)
GRAY = (200, 200, 200)
BLUE = (100, 100, 255)
DARK_GRAY = (50, 50, 50)
LIGHT_GRAY = (220, 220, 220)
BUTTON_COLOR = (70, 130, 180)
BUTTON_HOVER = (100, 160, 210)

# Параметры по умолчанию
min_point_distance = 2
base_smooth_speed = 0.001
base_straighten_speed = 0.0005
sharpness_boost = 3.0
SAG_THRESHOLD = 2.0
max_step = 1.5

DRAWING = 0
ANIMATING = 1
FINISHED = 2
PHASE_SMOOTH = 0
PHASE_STRAIGHTEN = 1

# Глобальные переменные
points = []
target_points = []
state = DRAWING
drawing = False
phase = PHASE_SMOOTH
show_menu = False

# Класс для ползунка
class Slider:
    def __init__(self, x, y, w, h, min_val, max_val, step, default, label):
        self.rect = pygame.Rect(x, y, w, h)
        self.min = min_val
        self.max = max_val
        self.step = step
        self.value = default
        self.label = label
        self.grabbed = False

    def handle_event(self, event):
        if event.type == pygame.MOUSEBUTTONDOWN:
            if self.rect.collidepoint(event.pos):
                self.grabbed = True
                self.update_value(event.pos[0])
        elif event.type == pygame.MOUSEBUTTONUP:
            self.grabbed = False
        elif event.type == pygame.MOUSEMOTION:
            if self.grabbed:
                self.update_value(event.pos[0])

    def update_value(self, mouse_x):
        # Нормализуем положение мыши относительно ползунка
        rel_x = max(0, min(self.rect.width, mouse_x - self.rect.x))
        t = rel_x / self.rect.width
        raw_val = self.min + (self.max - self.min) * t
        # Округляем с шагом
        self.value = round(raw_val / self.step) * self.step
        self.value = max(self.min, min(self.max, self.value))

    def draw(self, surf):
        # Подпись
        font = pygame.font.SysFont(None, 22)
        label_surf = font.render(f"{self.label}: {self.value:.3f}", True, BLACK)
        surf.blit(label_surf, (self.rect.x, self.rect.y - 25))
        # Фон ползунка
        pygame.draw.rect(surf, LIGHT_GRAY, self.rect)
        # Заполненная часть
        t = (self.value - self.min) / (self.max - self.min)
        fill_w = t * self.rect.width
        fill_rect = pygame.Rect(self.rect.x, self.rect.y, fill_w, self.rect.height)
        pygame.draw.rect(surf, BLUE, fill_rect)
        # Рамка
        pygame.draw.rect(surf, BLACK, self.rect, 1)
        # Круглая ручка
        handle_x = self.rect.x + fill_w
        handle_y = self.rect.centery
        pygame.draw.circle(surf, BLACK, (int(handle_x), int(handle_y)), 8)

# Инициализация слайдеров
menu_rect = pygame.Rect(WIDTH//2 - 200, HEIGHT//2 - 150, 400, 300)
sliders = []
slider_y = menu_rect.y + 50
slider_w = 300
slider_h = 14
slider_x = menu_rect.x + 50
sliders.append(Slider(slider_x, slider_y, slider_w, slider_h, 0.0005, 0.005, 0.0001, base_smooth_speed, "Скорость сглаживания"))
sliders.append(Slider(slider_x, slider_y + 60, slider_w, slider_h, 0.0002, 0.002, 0.0001, base_straighten_speed, "Скорость выпрямления"))
sliders.append(Slider(slider_x, slider_y + 120, slider_w, slider_h, 0.5, 5.0, 0.1, SAG_THRESHOLD, "Порог перехода"))
sliders.append(Slider(slider_x, slider_y + 180, slider_w, slider_h, 1.0, 5.0, 0.1, sharpness_boost, "Влияние остроты"))

def distance(p1, p2):
    return math.hypot(p1[0] - p2[0], p1[1] - p2[1])

def compute_targets(points):
    if len(points) < 2:
        return []
    start = points[0]
    end = points[-1]
    n = len(points)
    return [
        (start[0] + (end[0] - start[0]) * (i / (n - 1)),
         start[1] + (end[1] - start[1]) * (i / (n - 1)))
        for i in range(n)
    ]

def point_to_segment_distance(p, a, b):
    ax, ay = a
    bx, by = b
    px, py = p
    dx = bx - ax
    dy = by - ay
    if dx == 0 and dy == 0:
        return distance(p, a)
    t = ((px - ax) * dx + (py - ay) * dy) / (dx*dx + dy*dy)
    t = max(0.0, min(1.0, t))
    proj_x = ax + t * dx
    proj_y = ay + t * dy
    return distance(p, (proj_x, proj_y))

def max_sag(points):
    if len(points) < 3:
        return 0.0
    max_s = 0.0
    for i in range(1, len(points)-1):
        s = point_to_segment_distance(points[i], points[i-1], points[i+1])
        if s > max_s:
            max_s = s
    return max_s

def smooth_points(points, speed):
    if len(points) < 3:
        return points[:]
    new_points = list(points)
    for i in range(1, len(points)-1):
        mid_x = (points[i-1][0] + points[i+1][0]) / 2.0
        mid_y = (points[i-1][1] + points[i+1][1]) / 2.0
        dx = mid_x - new_points[i][0]
        dy = mid_y - new_points[i][1]
        dist = math.hypot(dx, dy)
        if dist == 0:
            continue
        sag = point_to_segment_distance(points[i], points[i-1], points[i+1])
        factor = 1 + sharpness_boost * (sag / 50.0)
        step = min(speed * factor, 1.0)
        max_move = min(max_step, dist * step)
        if dist < max_move:
            new_points[i] = (mid_x, mid_y)
        else:
            ratio = max_move / dist
            new_points[i] = (new_points[i][0] + dx * ratio,
                             new_points[i][1] + dy * ratio)
    return new_points

def straighten_points(points, targets, speed):
    if len(points) < 3:
        return points[:]
    new_points = list(points)
    for i in range(1, len(points)-1):
        dx = targets[i][0] - new_points[i][0]
        dy = targets[i][1] - new_points[i][1]
        dist = math.hypot(dx, dy)
        if dist == 0:
            continue
        step = min(speed, 1.0)
        max_move = min(max_step, dist * step)
        if dist < max_move:
            new_points[i] = targets[i]
        else:
            ratio = max_move / dist
            new_points[i] = (new_points[i][0] + dx * ratio,
                             new_points[i][1] + dy * ratio)
    return new_points

def draw_menu():
    # Затемнение
    s = pygame.Surface((WIDTH, HEIGHT), pygame.SRCALPHA)
    s.fill((0, 0, 0, 128))
    screen.blit(s, (0, 0))
    # Окно меню
    pygame.draw.rect(screen, WHITE, menu_rect)
    pygame.draw.rect(screen, BLACK, menu_rect, 2)
    # Заголовок
    font = pygame.font.SysFont(None, 30)
    title = font.render("Настройки", True, BLACK)
    screen.blit(title, (menu_rect.centerx - title.get_width()//2, menu_rect.y + 10))
    # Слайдеры
    for sl in sliders:
        sl.draw(screen)
    # Кнопка закрыть
    close_btn = pygame.Rect(menu_rect.right - 100, menu_rect.bottom - 40, 80, 30)
    pygame.draw.rect(screen, BUTTON_COLOR, close_btn)
    pygame.draw.rect(screen, BLACK, close_btn, 1)
    close_text = font.render("Закрыть", True, WHITE)
    screen.blit(close_text, (close_btn.centerx - close_text.get_width()//2, close_btn.centery - close_text.get_height()//2))
    return close_btn

def main():
    global state, points, target_points, drawing, phase, show_menu
    global base_smooth_speed, base_straighten_speed, SAG_THRESHOLD, sharpness_boost

    running = True
    # Кнопка "Настройки" в правом верхнем углу
    settings_btn = pygame.Rect(WIDTH - 110, 10, 100, 40)

    while running:
        screen.fill(WHITE)

        # События
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False

            # Обработка событий мыши для рисования (только если меню закрыто)
            if not show_menu:
                if event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                    # Проверка клика по кнопке настроек
                    if settings_btn.collidepoint(event.pos):
                        show_menu = True
                        continue
                    state = DRAWING
                    points = [event.pos]
                    target_points = []
                    drawing = True
                    phase = PHASE_SMOOTH

                if event.type == pygame.MOUSEBUTTONUP and event.button == 1:
                    if state == DRAWING and drawing:
                        drawing = False
                        if len(points) >= 3:
                            state = ANIMATING
                            phase = PHASE_SMOOTH
                        else:
                            state = DRAWING

                if event.type == pygame.MOUSEMOTION:
                    if state == DRAWING and drawing:
                        if not points or distance(points[-1], event.pos) > min_point_distance:
                            points.append(event.pos)
            else:
                # Меню открыто – обрабатываем события слайдеров и кнопки закрытия
                for sl in sliders:
                    sl.handle_event(event)
                if event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                    # Проверяем кнопку закрытия
                    close_btn = draw_menu()  # временно рисуем для получения rect
                    if close_btn.collidepoint(event.pos):
                        show_menu = False
                        # Обновляем глобальные параметры из слайдеров
                        base_smooth_speed = sliders[0].value
                        base_straighten_speed = sliders[1].value
                        SAG_THRESHOLD = sliders[2].value
                        sharpness_boost = sliders[3].value

        # Логика анимации (только если меню закрыто и идёт анимация)
        if not show_menu and state == ANIMATING:
            if phase == PHASE_SMOOTH:
                points = smooth_points(points, base_smooth_speed)
                if max_sag(points) < SAG_THRESHOLD:
                    phase = PHASE_STRAIGHTEN
                    target_points = compute_targets(points)
            else:  # PHASE_STRAIGHTEN
                points = straighten_points(points, target_points, base_straighten_speed)
                max_dev = 0.0
                for i in range(1, len(points)-1):
                    d = distance(points[i], target_points[i])
                    if d > max_dev:
                        max_dev = d
                if max_dev < 1.0:
                    points = target_points[:]
                    state = FINISHED

        # Отрисовка кривой
        if len(points) > 1:
            pygame.draw.lines(screen, BLACK, False, points, 2)
            pygame.draw.circle(screen, RED, (int(points[0][0]), int(points[0][1])), 5)
            pygame.draw.circle(screen, RED, (int(points[-1][0]), int(points[-1][1])), 5)

        if not show_menu and state == ANIMATING and phase == PHASE_STRAIGHTEN and target_points:
            pygame.draw.lines(screen, GRAY, False, target_points, 1)

        # Кнопка "Настройки"
        mouse_pos = pygame.mouse.get_pos()
        color = BUTTON_HOVER if settings_btn.collidepoint(mouse_pos) else BUTTON_COLOR
        pygame.draw.rect(screen, color, settings_btn)
        pygame.draw.rect(screen, BLACK, settings_btn, 2)
        font = pygame.font.SysFont(None, 24)
        text = font.render("Настройки", True, WHITE)
        screen.blit(text, (settings_btn.centerx - text.get_width()//2, settings_btn.centery - text.get_height()//2))

        # Меню (если открыто) – рисуется поверх всего
        if show_menu:
            draw_menu()

        pygame.display.flip()
        clock.tick(60)

    pygame.quit()
    sys.exit()


if __name__ == "__main__":
    main()
