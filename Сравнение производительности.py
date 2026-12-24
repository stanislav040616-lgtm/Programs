import timeit

# --- 1. Целочисленное деление ---
t1 = timeit.timeit('a // b', setup='a = 123456789; b = 7', number=5_000_000)
t2 = timeit.timeit('int(a / b)', setup='a = 123456789; b = 7', number=5_000_000)
t3 = timeit.timeit('divmod(a, b)[0]', setup='a = 123456789; b = 7', number=5_000_000)

print("=== // vs аналоги ===")
print(f"a // b          : {t1:.4f}")
print(f"int(a / b)      : {t2:.4f}")
print(f"divmod(a, b)[0] : {t3:.4f}")
print()

# --- 2. Тернарный оператор vs if/else ---
setup_tern = "a = 10; b = 20; cond = True"

t4 = timeit.timeit('x = a if cond else b', setup=setup_tern, number=5_000_000)

stmt_if = """
if cond:
    x = a
else:
    x = b
"""
t5 = timeit.timeit(stmt_if, setup=setup_tern, number=5_000_000)

print("=== тернарный оператор vs if/else ===")
print(f"a if cond else b : {t4:.4f}")
print(f"if/else          : {t5:.4f}")
print()

# --- 3. Умножение vs возведение в степень ---
t6 = timeit.timeit('a * a', setup='a = 12345', number=5_000_000)
t7 = timeit.timeit('a ** 2', setup='a = 12345', number=5_000_000)

print("=== умножение vs степень ===")
print(f"a * a  : {t6:.4f}")
print(f"a ** 2 : {t7:.4f}")
print()

# --- 4. Сравнение скорости функций внутри print ---
# Имитируем "срез" через условный вывод (без реального print, чтобы не тормозить I/O)
setup_choice = "a = 1; b = 2; flag = True"

t8 = timeit.timeit('s = str(a if flag else b)', setup=setup_choice, number=5_000_000)

stmt_if2 = """
if flag:
    s = str(a)
else:
    s = str(b)
"""
t9 = timeit.timeit(stmt_if2, setup=setup_choice, number=5_000_000)

print("=== выбор значения для вывода ===")
print(f"str(a if flag else b) : {t8:.4f}")
print(f"if/else + str         : {t9:.4f}")