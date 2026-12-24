import numpy as np
import matplotlib.pyplot as plt
from math import sqrt, inf

# -------------------- Вспомогательные классы и функции --------------------

class Ray:
    """Луч: начало (origin) и направление (direction)"""
    def __init__(self, origin, direction):
        self.origin = np.array(origin, dtype=float)
        self.direction = np.array(direction, dtype=float)
        self.direction = self.direction / np.linalg.norm(self.direction)  # нормализуем

class Sphere:
    """Сфера: центр, радиус, цвет (RGB), коэффициент отражения"""
    def __init__(self, center, radius, color, reflection=0.0):
        self.center = np.array(center, dtype=float)
        self.radius = float(radius)
        self.color = np.array(color, dtype=float) / 255.0   # 0..1
        self.reflection = reflection  # 0 - матовая, 1 - зеркальная

    def intersect(self, ray):
        """Возвращает расстояние t до ближайшего пересечения с лучом, или inf, если нет"""
        oc = ray.origin - self.center
        a = np.dot(ray.direction, ray.direction)
        b = 2.0 * np.dot(oc, ray.direction)
        c = np.dot(oc, oc) - self.radius * self.radius
        discriminant = b*b - 4*a*c
        if discriminant < 0:
            return inf
        else:
            t1 = (-b - sqrt(discriminant)) / (2*a)
            t2 = (-b + sqrt(discriminant)) / (2*a)
            # Берём ближайшее положительное пересечение
            if t1 > 1e-6:
                return t1
            elif t2 > 1e-6:
                return t2
            else:
                return inf

    def normal(self, point):
        """Нормаль к поверхности в точке"""
        return (point - self.center) / self.radius


# -------------------- Сцена и настройки --------------------

# Создаём сцену: список сфер
scene = [
    Sphere(center=[-1.0, 0.0, -4.0], radius=1.0, color=[255, 50, 50], reflection=0.0),
    Sphere(center=[ 1.5, -0.5, -5.0], radius=1.2, color=[50, 50, 255], reflection=0.7)
]

# Источник света (точечный)
light_pos = np.array([0.0, 3.0, -2.0])
light_color = np.array([1.0, 1.0, 1.0])

# Параметры камеры
width = 400
height = 300
camera_pos = np.array([0.0, 0.0, 0.0])
# Направление взгляда: вдоль -Z
aspect_ratio = width / height
fov = 60.0  # градусы
focal_length = 1.0

# Максимальная глубина рекурсии для отражений
MAX_DEPTH = 3

# Фоновый цвет (небо)
bg_color = np.array([0.2, 0.2, 0.3])


# -------------------- Функция трассировки --------------------

def trace(ray, depth=0):
    """
    Основная функция: возвращает цвет (RGB) для данного луча.
    Рекурсивно считает отражения.
    """
    # Находим ближайшее пересечение со всеми объектами сцены
    closest_t = inf
    hit_sphere = None
    for sphere in scene:
        t = sphere.intersect(ray)
        if t < closest_t:
            closest_t = t
            hit_sphere = sphere

    if hit_sphere is None:
        return bg_color  # фон

    # Точка пересечения и нормаль
    hit_point = ray.origin + closest_t * ray.direction
    normal = hit_sphere.normal(hit_point)
    # Нормаль всегда направлена наружу, но для корректного освещения повернём к камере
    if np.dot(normal, ray.direction) > 0:
        normal = -normal  # чтобы нормаль смотрела на камеру

    # ---- Диффузное освещение (закон косинуса Ламберта) ----
    light_dir = light_pos - hit_point
    light_dist = np.linalg.norm(light_dir)
    light_dir = light_dir / light_dist
    # Проверка тени: луч от точки к источнику
    shadow_ray = Ray(hit_point + normal * 1e-4, light_dir)
    shadow_t = inf
    for sphere in scene:
        t = sphere.intersect(shadow_ray)
        if t < shadow_t and t < light_dist:
            shadow_t = t
            break
    in_shadow = (shadow_t < light_dist)

    # Если не в тени, считаем диффузный вклад
    if not in_shadow:
        diffuse = max(0.0, np.dot(normal, light_dir))
        ambient = 0.1  # фоновое освещение
        diffuse_color = (ambient + diffuse * 0.9) * hit_sphere.color * light_color
    else:
        diffuse_color = 0.1 * hit_sphere.color  # только ambient

    # ---- Отражение (рекурсивный вызов) ----
    reflection_color = np.array([0.0, 0.0, 0.0])
    if depth < MAX_DEPTH and hit_sphere.reflection > 0:
        # Отражённое направление: R = D - 2*(D·N)*N
        reflected_dir = ray.direction - 2 * np.dot(ray.direction, normal) * normal
        reflected_ray = Ray(hit_point + normal * 1e-4, reflected_dir)
        reflection_color = trace(reflected_ray, depth + 1) * hit_sphere.reflection

    # Итоговый цвет = диффузный + отражённый
    final_color = diffuse_color + reflection_color
    # Ограничиваем яркость
    return np.clip(final_color, 0.0, 1.0)


# -------------------- Генерация изображения --------------------

image = np.zeros((height, width, 3))

for y in range(height):
    for x in range(width):
        # Преобразуем координаты пикселя в направление луча (pinhole камера)
        # Экранная координата от -1 до 1 с учётом aspect ratio
        screen_x = (x / width) * 2 - 1
        screen_y = -((y / height) * 2 - 1)  # инвертируем Y
        screen_x *= aspect_ratio * np.tan(np.radians(fov/2))
        screen_y *= np.tan(np.radians(fov/2))

        direction = np.array([screen_x, screen_y, -focal_length])
        ray = Ray(camera_pos, direction)
        color = trace(ray)
        image[y, x] = color

# Отображаем результат
plt.figure(figsize=(10, 8))
plt.imshow(image)
plt.axis('off')
plt.title('Трассировка лучей: красная (матовая) + синяя (зеркальная)')
plt.show()