FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt worker.py test_worker.py ./
# Keep dependency installation and model caching in one layer, including on VFS-backed Docker.
RUN useradd --create-home worker \
    && pip install --no-cache-dir -r requirements.txt \
    && mkdir -p /opt/models \
    && U2NET_HOME=/opt/models python -c "from rembg import new_session; new_session('u2netp')" \
    && chmod -R a+rX /opt/models \
    && chown -R worker:worker /app
USER worker
ENV U2NET_HOME=/opt/models
CMD ["python", "-u", "worker.py"]
