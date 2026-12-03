FROM mongo-express:1.0.2@sha256:1b23d7976f0210dbec74045c209e52fbb26d29b2e873d6c6fa3d3f0ae32c2a64

COPY patch-collection-metadata.js /tmp/patch-collection-metadata.js
RUN node /tmp/patch-collection-metadata.js /app/lib/routes/collection.js \
    && rm /tmp/patch-collection-metadata.js
