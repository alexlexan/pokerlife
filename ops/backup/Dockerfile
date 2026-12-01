FROM postgres:16-alpine
RUN apk add --no-cache aws-cli
# novps S3 needs path-style URLs (the parser sets forcePathStyle for the same reason)
RUN mkdir -p /root/.aws && printf '[default]\ns3 =\n    addressing_style = path\n' > /root/.aws/config
COPY backup.sh /backup.sh
RUN chmod +x /backup.sh
CMD ["/backup.sh"]
