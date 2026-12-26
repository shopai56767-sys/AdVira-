"""Небольшая учебная нейросеть. На входе текст, на выходе один тип движения."""
import re
import numpy as np

# Класс задаётся ключом. Каждая фраза — один обучающий пример.
EXAMPLES = {
    "in": [
        "приближение к товару", "плавно приблизь камеру", "наезд на логотип",
        "камера движется вперед", "крупный план", "покажи деталь крупно",
        "макро съемка", "увеличь товар", "приблизить сумку", "сделай ближе",
        "медленно приближается", "zoom in", "push in", "close up", "macro",
    ],
    "out": [
        "камера отдаляется", "плавное отдаление камеры", "отъезд камеры",
        "покажи общий план", "камера назад", "плавно отдали", "отдалить товар",
        "отъезжай назад", "уменьши товар", "из крупного плана в общий",
        "zoom out", "pull back", "pull out", "move away",
    ],
    "pan": [
        "плавная панорама", "панорамирование", "слева направо", "справа налево",
        "камера вправо", "камера влево", "движение в сторону", "проезд вдоль сумки",
        "двигайся вбок", "горизонтальное движение", "скольжение камеры",
        "sideways", "pan right", "pan left", "slide across",
    ],
}
NAMES = {"in": "Приближение", "out": "Отдаление", "pan": "Панорама"}
EFFECTS = {"plain": "Без эффектов", "light": "Блик", "dust": "Искры"}

def tokens(text):
    # Фрагменты слов дают сходные признаки разным окончаниям.
    words = re.findall(r"[а-яa-z]+", text.lower().replace("ё", "е"))
    return {w[i:i+n] for word in words for w in ["^"+word+"$"]
            for n in (3, 4, 5) for i in range(len(w)-n+1)}

samples = [(tokens(phrase), i) for i, phrases in enumerate(EXAMPLES.values())
           for phrase in phrases]
vocab = sorted(set().union(*(s for s, _ in samples)))

def vector(features):
    x = np.array([t in features for t in vocab], dtype=np.float32)
    return x / max(float(np.linalg.norm(x)), 1.)

def softmax(scores):
    e = np.exp(scores - scores.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

def train():
    # Два слоя, 16 скрытых нейронов. Обучаем веса градиентным спуском.
    x = np.stack([vector(s) for s, _ in samples])
    y = np.eye(len(EXAMPLES), dtype=np.float32)[[i for _, i in samples]]
    rng = np.random.default_rng(42)
    a = rng.normal(0, .08, (x.shape[1], 16)).astype('float32')
    b = rng.normal(0, .15, (16, y.shape[1])).astype('float32')
    for _ in range(180):
        hidden = np.tanh(x @ a)
        error = (softmax(hidden @ b) - y) / len(x)
        grad_a = x.T @ ((error @ b.T) * (1 - hidden ** 2))
        b -= 0.8 * (hidden.T @ error)
        a -= 0.8 * grad_a
    return a, b

A, B = train()

def plan(prompt, motion="auto", effect="auto"):
    text = prompt.lower().replace("ё", "е")
    if motion == "auto":
        x = vector(tokens(text))
        scores = softmax(np.tanh(x @ A) @ B)
        motion = list(EXAMPLES)[int(scores.argmax())] if scores.max() >= .53 else "in"
    if effect == "auto":
        if re.search(r"без (?:эффект|блик|искр)|no effects", text):
            effect = "plain"
        elif re.search(r"искр|частиц|пылин|блестк|spark|dust", text):
            effect = "dust"
        elif re.search(r"блик|луч|сияни|светов|glow|flare", text):
            effect = "light"
        else:
            effect = "plain"
    return dict(motion=motion, effect=effect,
                reverse=bool(re.search("налево|влево|left", text)),
                label=NAMES[motion] + " · " + EFFECTS[effect])
