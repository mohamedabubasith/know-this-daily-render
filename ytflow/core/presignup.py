"""Only the first person to sign up gets an account; after that sign-up is closed."""
import boto3

idp = boto3.client("cognito-idp")


def handler(event, _ctx):
    users = idp.list_users(UserPoolId=event["userPoolId"], Limit=1).get("Users", [])
    if users:
        raise Exception("Sign-up is closed for this app")
    event["response"]["autoConfirmUser"] = True
    if event["request"].get("userAttributes", {}).get("email"):
        event["response"]["autoVerifyEmail"] = True
    return event
