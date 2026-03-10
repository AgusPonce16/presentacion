FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Crear carpeta uploads si no existe
RUN mkdir -p uploads

EXPOSE 5000

CMD ["python", "server.py"]
