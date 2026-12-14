FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home prep && mkdir -p /data && chown prep:prep /data
COPY . .
USER prep
ENV DB_PATH=/data/prep.db
EXPOSE 8000
CMD ["gunicorn","--workers","2","--threads","2","--bind","0.0.0.0:8000","app:app"]
