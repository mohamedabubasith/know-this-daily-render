from ytflow_sdk import BaseNode


class TriggerNode(BaseNode):
    def run(self, inputs, config):
        return {"script": config.get("script", ""), "title": config.get("title", "")}
