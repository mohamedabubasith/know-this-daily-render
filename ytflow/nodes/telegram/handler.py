import os

import requests

from ytflow_sdk import BaseNode, NodeError, RetryableError

class TelegramNode(BaseNode):
    def run(self, inputs, config):
        token = self.ctx.get_key(config["tokenKey"])
        if not token:
            raise NodeError(f"Save {config['tokenKey']} on the Keys page first")
        text = "\n\n".join(t for t in [config.get("message"), inputs.get("text")] if t)[:1000]
        api = f"https://api.telegram.org/bot{token}"
        video = inputs.get("video")
        if video:
            path = self.ctx.download(video, "video.mp4")
            if os.path.getsize(path) < 49 * 1024 * 1024:
                with open(path, "rb") as f:
                    r = requests.post(f"{api}/sendVideo", data={"chat_id": config["chatId"], "caption": text,
                                                                "supports_streaming": "true"},
                                      files={"video": f}, timeout=300)
            else:
                link = self.ctx.share_link(video, 6 * 24 * 3600)
                r = requests.post(f"{api}/sendMessage", data={"chat_id": config["chatId"], "text": f"{text}\n{link}"}, timeout=60)
        else:
            r = requests.post(f"{api}/sendMessage", data={"chat_id": config["chatId"], "text": text or "(empty)"}, timeout=60)
        if r.status_code == 429 or r.status_code >= 500:
            raise RetryableError(f"Telegram answered {r.status_code}")
        body = r.json()
        if not body.get("ok"):
            raise NodeError(f"Telegram refused: {body.get('description', r.text[:200])}")
        self.log("sent")
        return {"result": {"messageId": body["result"]["message_id"]}}
