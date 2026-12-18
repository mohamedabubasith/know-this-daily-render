"""Writes template.json, the one CloudFormation stack for ytflow.

Phase=1 creates only the two buckets, so code and models can be uploaded.
Phase=2 adds everything else.
Run: python3 make_template.py > template.json
"""
import json
import os

BOOTSTRAP = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "runtime", "worker", "bootstrap.sh")).read()

def sub(s): return {"Fn::Sub": s}
def ref(x): return {"Ref": x}
def att(x, a): return {"Fn::GetAtt": [x, a]}
FULL = "Full"

R = {}
def res(name, typ, props, cond=True, **extra):
    r = {"Type": typ, "Properties": props, **extra}
    if cond:
        r["Condition"] = FULL
    R[name] = r

# ---------------- phase 1 ----------------
res("ArtifactBucket", "AWS::S3::Bucket", {
    "PublicAccessBlockConfiguration": {"BlockPublicAcls": True, "BlockPublicPolicy": True, "IgnorePublicAcls": True, "RestrictPublicBuckets": True},
    "LifecycleConfiguration": {"Rules": [{"Id": "old-builds", "Status": "Enabled", "Prefix": "build/", "ExpirationInDays": 14}]}}, cond=False)
res("MediaBucket", "AWS::S3::Bucket", {
    "PublicAccessBlockConfiguration": {"BlockPublicAcls": True, "BlockPublicPolicy": True, "IgnorePublicAcls": True, "RestrictPublicBuckets": True},
    "LifecycleConfiguration": {"Rules": [{"Id": "old-runs", "Status": "Enabled", "Prefix": "runs/", "ExpirationInDays": 30}]}}, cond=False)
# ---------------- phase 2 ----------------
SM_ARN = sub("arn:aws:states:${AWS::Region}:${AWS::AccountId}:stateMachine:ytflow-runs")
res("Table", "AWS::DynamoDB::Table", {
    "TableName": "ytflow", "BillingMode": "PAY_PER_REQUEST",
    "AttributeDefinitions": [{"AttributeName": a, "AttributeType": "S"} for a in ("pk", "sk", "gsi1pk", "gsi1sk")],
    "KeySchema": [{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
    "GlobalSecondaryIndexes": [{"IndexName": "gsi1", "KeySchema": [{"AttributeName": "gsi1pk", "KeyType": "HASH"}, {"AttributeName": "gsi1sk", "KeyType": "RANGE"}],
                                "Projection": {"ProjectionType": "ALL"}}]})

lambda_trust = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": ["lambda.amazonaws.com", "ecs-tasks.amazonaws.com"]}, "Action": "sts:AssumeRole"}]}
res("AppRole", "AWS::IAM::Role", {
    "AssumeRolePolicyDocument": lambda_trust,
    "ManagedPolicyArns": ["arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"],
    "Policies": [{"PolicyName": "app", "PolicyDocument": {"Version": "2012-10-17", "Statement": [
        {"Effect": "Allow", "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:Query"],
         "Resource": [att("Table", "Arn"), sub("${Table.Arn}/index/*")]},
        {"Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject"], "Resource": [sub("${MediaBucket.Arn}/*"), sub("${ArtifactBucket.Arn}/nodes/*")]},
        {"Effect": "Allow", "Action": "s3:GetObject", "Resource": [sub("${ArtifactBucket.Arn}/models/*"), sub("${ArtifactBucket.Arn}/core/*")]},
        {"Effect": "Allow", "Action": ["ssm:GetParameter", "ssm:PutParameter", "ssm:DeleteParameter"], "Resource": sub("arn:aws:ssm:${AWS::Region}:${AWS::AccountId}:parameter/ytflow/keys/*")},
        {"Effect": "Allow", "Action": "ssm:GetParametersByPath", "Resource": sub("arn:aws:ssm:${AWS::Region}:${AWS::AccountId}:parameter/ytflow/keys")},
        {"Effect": "Allow", "Action": "states:StartExecution", "Resource": SM_ARN},
        {"Effect": "Allow", "Action": "states:StopExecution", "Resource": sub("arn:aws:states:${AWS::Region}:${AWS::AccountId}:execution:ytflow-runs:*")},
        {"Effect": "Allow", "Action": ["scheduler:CreateSchedule", "scheduler:UpdateSchedule", "scheduler:DeleteSchedule", "scheduler:GetSchedule"],
         "Resource": sub("arn:aws:scheduler:${AWS::Region}:${AWS::AccountId}:schedule/default/ytflow-*")},
        {"Effect": "Allow", "Action": "iam:PassRole", "Resource": att("SchedulerRole", "Arn")}]}}]})
res("SchedulerRole", "AWS::IAM::Role", {
    "AssumeRolePolicyDocument": {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "scheduler.amazonaws.com"}, "Action": "sts:AssumeRole"}]},
    "Policies": [{"PolicyName": "invoke", "PolicyDocument": {"Version": "2012-10-17", "Statement": [
        {"Effect": "Allow", "Action": "lambda:InvokeFunction", "Resource": sub("arn:aws:lambda:${AWS::Region}:${AWS::AccountId}:function:ytflow-engine")}]}}]})

common_env = {"TABLE_NAME": ref("Table"), "MEDIA_BUCKET": ref("MediaBucket"), "ARTIFACT_BUCKET": ref("ArtifactBucket"), "STATE_MACHINE_ARN": SM_ARN}
def zipfn(name, logical, handler, env, timeout=60, mem=512, role=None):
    res(logical + "Logs", "AWS::Logs::LogGroup", {"LogGroupName": f"/aws/lambda/{name}", "RetentionInDays": 7})
    res(logical, "AWS::Lambda::Function", {
        "FunctionName": name, "Runtime": "python3.12", "Handler": handler, "Timeout": timeout, "MemorySize": mem,
        "Role": role or att("AppRole", "Arn"), "Code": {"S3Bucket": ref("ArtifactBucket"), "S3Key": ref("CoreKey")},
        "Environment": {"Variables": env}}, DependsOn=[logical + "Logs"])
zipfn("ytflow-engine", "EngineFn", "engine.handler", common_env)
zipfn("ytflow-api", "ApiFn", "api.handler", {**common_env, "ENGINE_ARN": att("EngineFn", "Arn"), "SCHEDULER_ROLE_ARN": att("SchedulerRole", "Arn")}, timeout=29)

res("NodeRunnerLogs", "AWS::Logs::LogGroup", {"LogGroupName": "/aws/lambda/ytflow-noderunner", "RetentionInDays": 7})
res("NodeRunnerFn", "AWS::Lambda::Function", {
    "FunctionName": "ytflow-noderunner", "Runtime": "python3.12", "Handler": "noderunner.handler", "Timeout": 900,
    "MemorySize": ref("NodeMemory"), "EphemeralStorage": {"Size": 2048}, "Role": att("AppRole", "Arn"),
    "Code": {"S3Bucket": ref("ArtifactBucket"), "S3Key": ref("RunnerKey")},
    "Environment": {"Variables": {**{k: common_env[k] for k in ("TABLE_NAME", "MEDIA_BUCKET", "ARTIFACT_BUCKET")},
                                  "KOKORO_DIR": "/tmp/kokoro", "MODEL_PREFIX": "models/kokoro/"}}}, DependsOn=["NodeRunnerLogs"])

res("PreSignupRole", "AWS::IAM::Role", {
    "AssumeRolePolicyDocument": {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "lambda.amazonaws.com"}, "Action": "sts:AssumeRole"}]},
    "ManagedPolicyArns": ["arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"],
    "Policies": [{"PolicyName": "list", "PolicyDocument": {"Version": "2012-10-17", "Statement": [
        {"Effect": "Allow", "Action": "cognito-idp:ListUsers", "Resource": sub("arn:aws:cognito-idp:${AWS::Region}:${AWS::AccountId}:userpool/*")}]}}]})
zipfn("ytflow-presignup", "PreSignupFn", "presignup.handler", {}, timeout=10, mem=256, role=att("PreSignupRole", "Arn"))
res("UserPool", "AWS::Cognito::UserPool", {
    "UserPoolName": "ytflow-users", "UsernameAttributes": ["email"], "AutoVerifiedAttributes": ["email"],
    "AdminCreateUserConfig": {"AllowAdminCreateUserOnly": False},
    "AccountRecoverySetting": {"RecoveryMechanisms": [{"Name": "verified_email", "Priority": 1}]},
    "Policies": {"PasswordPolicy": {"MinimumLength": 10, "RequireLowercase": False, "RequireUppercase": False, "RequireNumbers": False, "RequireSymbols": False}},
    "LambdaConfig": {"PreSignUp": att("PreSignupFn", "Arn")}})
res("PreSignupPerm", "AWS::Lambda::Permission", {"Action": "lambda:InvokeFunction", "FunctionName": ref("PreSignupFn"),
                                                 "Principal": "cognito-idp.amazonaws.com", "SourceArn": att("UserPool", "Arn")})
res("UserPoolClient", "AWS::Cognito::UserPoolClient", {
    "UserPoolId": ref("UserPool"), "ClientName": "web", "GenerateSecret": False,
    "ExplicitAuthFlows": ["ALLOW_USER_SRP_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"], "PreventUserExistenceErrors": "ENABLED",
    "AccessTokenValidity": 12, "IdTokenValidity": 12, "RefreshTokenValidity": 30,
    "TokenValidityUnits": {"AccessToken": "hours", "IdToken": "hours", "RefreshToken": "days"}})

# ---- worker containers (Fargate Spot) ----
res("Cluster", "AWS::ECS::Cluster", {"ClusterName": "ytflow", "CapacityProviders": ["FARGATE", "FARGATE_SPOT"],
                                     "DefaultCapacityProviderStrategy": [{"CapacityProvider": "FARGATE_SPOT", "Weight": 1}]})
res("WorkerLogs", "AWS::Logs::LogGroup", {"LogGroupName": "/ytflow/worker", "RetentionInDays": 7})
res("ExecRole", "AWS::IAM::Role", {
    "AssumeRolePolicyDocument": {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "ecs-tasks.amazonaws.com"}, "Action": "sts:AssumeRole"}]},
    "ManagedPolicyArns": ["arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"]})
res("WorkerSG", "AWS::EC2::SecurityGroup", {"GroupDescription": "ytflow worker tasks (outbound only)", "VpcId": ref("VpcId")})
res("WorkerTask", "AWS::ECS::TaskDefinition", {
    "Family": "ytflow-worker", "Cpu": "2048", "Memory": "4096", "NetworkMode": "awsvpc", "RequiresCompatibilities": ["FARGATE"],
    "RuntimePlatform": {"OperatingSystemFamily": "LINUX", "CpuArchitecture": "X86_64"},
    "ExecutionRoleArn": att("ExecRole", "Arn"), "TaskRoleArn": att("AppRole", "Arn"),
    "ContainerDefinitions": [{"Name": "worker", "Image": "public.ecr.aws/docker/library/node:22-bookworm-slim", "Essential": True,
        "Command": ["bash", "-c", BOOTSTRAP],
        "Environment": [{"Name": k, "Value": common_env[k]} for k in ("TABLE_NAME", "MEDIA_BUCKET", "ARTIFACT_BUCKET")]
                       + [{"Name": "AWS_REGION", "Value": ref("AWS::Region")}, {"Name": "CORE_KEY", "Value": ref("CoreKey")}],
        "LogConfiguration": {"LogDriver": "awslogs", "Options": {"awslogs-group": "/ytflow/worker", "awslogs-region": ref("AWS::Region"), "awslogs-stream-prefix": "w"}}}]},
    DependsOn=["WorkerLogs"])

# ---- the run engine (Step Functions walks the steps; logic lives in EngineFn) ----
def eng(action, params, nxt=None, result="null"):
    s = {"Type": "Task", "Resource": "arn:aws:states:::lambda:invoke",
         "Parameters": {"FunctionName": "${Engine}", "Payload": {"action": action, **params}},
         "Retry": [{"ErrorEquals": ["Lambda.ServiceException", "Lambda.AWSLambdaException", "Lambda.SdkClientException", "Lambda.TooManyRequestsException"],
                    "IntervalSeconds": 2, "MaxAttempts": 4, "BackoffRate": 2}]}
    if result == "null":
        s["ResultPath"] = None
    else:
        s.update(result)
    if nxt:
        s["Next"] = nxt
    return s
ids = {"runId.$": "$.runId", "nodeId.$": "$.nodeId", "attempt.$": "$.attempt"}
catch_to_decide = [{"ErrorEquals": ["States.ALL"], "ResultPath": "$.error", "Next": "Decide"}]
item = {
    "StartAt": "Mark",
    "States": {
        "Mark": eng("start_attempt", ids, "Route"),
        "Route": {"Type": "Choice", "Choices": [{"Variable": "$.runtime", "StringEquals": "worker", "Next": "RunWorker"}], "Default": "RunLambda"},
        "RunLambda": {"Type": "Task", "Resource": "arn:aws:states:::lambda:invoke", "TimeoutSecondsPath": "$.timeout",
                      "Parameters": {"FunctionName": "${NodeRunner}", "Payload": ids}, "ResultPath": None, "Catch": catch_to_decide, "Next": "Verify"},
        "RunWorker": {"Type": "Task", "Resource": "arn:aws:states:::ecs:runTask.sync", "TimeoutSecondsPath": "$.timeout",
                      "Parameters": {"Cluster": "${Cluster}", "TaskDefinition": "${TaskDef}", "PlatformVersion": "LATEST",
                                     "CapacityProviderStrategy": [{"CapacityProvider": "FARGATE_SPOT", "Weight": 1}],
                                     "NetworkConfiguration": {"AwsvpcConfiguration": {"Subnets": ["${Subnet1}", "${Subnet2}", "${Subnet3}"], "SecurityGroups": ["${SG}"], "AssignPublicIp": "ENABLED"}},
                                     "Overrides": {"ContainerOverrides": [{"Name": "worker", "Environment": [
                                         {"Name": "RUN_ID", "Value.$": "$.runId"}, {"Name": "NODE_ID", "Value.$": "$.nodeId"},
                                         {"Name": "ATTEMPT", "Value.$": "States.Format('{}', $.attempt)"}]}]}},
                      "ResultPath": None, "Catch": catch_to_decide, "Next": "Verify"},
        "Verify": {**eng("verify", ids), "Catch": catch_to_decide, "End": True},
        "Decide": eng("decide", {**ids, "error.$": "$.error"}, "Again?", {"ResultSelector": {"retry.$": "$.Payload.retry", "wait.$": "$.Payload.wait", "attempt.$": "$.Payload.attempt"}, "ResultPath": "$.decision"}),
        "Again?": {"Type": "Choice", "Choices": [{"Variable": "$.decision.retry", "BooleanEquals": True, "Next": "WaitBeforeRetry"}], "Default": "NodeFailed"},
        "WaitBeforeRetry": {"Type": "Wait", "SecondsPath": "$.decision.wait", "Next": "NextAttempt"},
        "NextAttempt": {"Type": "Pass", "Parameters": {"runId.$": "$.runId", "nodeId.$": "$.nodeId", "runtime.$": "$.runtime", "timeout.$": "$.timeout", "attempt.$": "$.decision.attempt"}, "Next": "Mark"},
        "NodeFailed": {"Type": "Fail", "Error": "NodeFailed", "Cause": "A node used up its retries"},
    }}
definition = {
    "Comment": "ytflow run interpreter: runs a workflow's nodes in order, retrying each by its own policy",
    "StartAt": "Prepare",
    "States": {
        "Prepare": eng("prepare", {"runId.$": "$.runId", "resume.$": "$.resume"}, "RunNodes",
                       {"ResultSelector": {"steps.$": "$.Payload.steps"}, "ResultPath": "$.plan"}) | {"Catch": [{"ErrorEquals": ["States.ALL"], "ResultPath": "$.error", "Next": "RunFailed"}]},
        "RunNodes": {"Type": "Map", "ItemsPath": "$.plan.steps", "MaxConcurrency": 1,
                     "ItemSelector": {"runId.$": "$.runId", "nodeId.$": "$$.Map.Item.Value.nodeId", "runtime.$": "$$.Map.Item.Value.runtime",
                                      "timeout.$": "$$.Map.Item.Value.timeout", "attempt": 1},
                     "ItemProcessor": {"ProcessorConfig": {"Mode": "INLINE"}, **item},
                     "ResultPath": None, "Catch": [{"ErrorEquals": ["States.ALL"], "ResultPath": "$.error", "Next": "RunFailed"}], "Next": "RunSucceeded"},
        "RunSucceeded": eng("finish", {"runId.$": "$.runId", "status": "succeeded"}, None) | {"End": True},
        "RunFailed": eng("finish", {"runId.$": "$.runId", "status": "failed", "error.$": "$.error.Cause"}, "Failed"),
        "Failed": {"Type": "Fail", "Error": "RunFailed"},
    }}
res("SmRole", "AWS::IAM::Role", {
    "AssumeRolePolicyDocument": {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "states.amazonaws.com"}, "Action": "sts:AssumeRole"}]},
    "Policies": [{"PolicyName": "run", "PolicyDocument": {"Version": "2012-10-17", "Statement": [
        {"Effect": "Allow", "Action": "lambda:InvokeFunction", "Resource": [att("EngineFn", "Arn"), att("NodeRunnerFn", "Arn")]},
        {"Effect": "Allow", "Action": "ecs:RunTask", "Resource": sub("arn:aws:ecs:${AWS::Region}:${AWS::AccountId}:task-definition/ytflow-worker:*")},
        {"Effect": "Allow", "Action": ["ecs:StopTask", "ecs:DescribeTasks"], "Resource": "*"},
        {"Effect": "Allow", "Action": ["events:PutTargets", "events:PutRule", "events:DescribeRule"],
         "Resource": sub("arn:aws:events:${AWS::Region}:${AWS::AccountId}:rule/StepFunctionsGetEventsForECSTaskRule")},
        {"Effect": "Allow", "Action": "iam:PassRole", "Resource": [att("ExecRole", "Arn"), att("AppRole", "Arn")]}]}}]})
res("StateMachine", "AWS::StepFunctions::StateMachine", {
    "StateMachineName": "ytflow-runs", "StateMachineType": "STANDARD", "RoleArn": att("SmRole", "Arn"),
    "DefinitionString": json.dumps(definition),
    "DefinitionSubstitutions": {"Engine": att("EngineFn", "Arn"), "NodeRunner": att("NodeRunnerFn", "Arn"), "Cluster": att("Cluster", "Arn"),
                                "TaskDef": ref("WorkerTask"), "SG": ref("WorkerSG"),
                                **{f"Subnet{i+1}": {"Fn::Select": [i, ref("Subnets")]} for i in range(3)}}})

# ---- HTTP API ----
res("HttpApi", "AWS::ApiGatewayV2::Api", {"Name": "ytflow-api", "ProtocolType": "HTTP",
    "CorsConfiguration": {"AllowOrigins": ["*"], "AllowHeaders": ["authorization", "content-type"], "AllowMethods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"], "MaxAge": 3600}})
res("ApiAuth", "AWS::ApiGatewayV2::Authorizer", {"ApiId": ref("HttpApi"), "Name": "cognito", "AuthorizerType": "JWT",
    "IdentitySource": ["$request.header.Authorization"],
    "JwtConfiguration": {"Audience": [ref("UserPoolClient")], "Issuer": sub("https://cognito-idp.${AWS::Region}.amazonaws.com/${UserPool}")}})
res("ApiInteg", "AWS::ApiGatewayV2::Integration", {"ApiId": ref("HttpApi"), "IntegrationType": "AWS_PROXY", "PayloadFormatVersion": "2.0",
    "IntegrationUri": att("ApiFn", "Arn")})
res("ApiRoute", "AWS::ApiGatewayV2::Route", {"ApiId": ref("HttpApi"), "RouteKey": "ANY /{proxy+}", "AuthorizationType": "JWT",
    "AuthorizerId": ref("ApiAuth"), "Target": sub("integrations/${ApiInteg}")})
res("ApiStage", "AWS::ApiGatewayV2::Stage", {"ApiId": ref("HttpApi"), "StageName": "$default", "AutoDeploy": True,
    "DefaultRouteSettings": {"ThrottlingBurstLimit": 20, "ThrottlingRateLimit": 10}})
res("ApiPerm", "AWS::Lambda::Permission", {"Action": "lambda:InvokeFunction", "FunctionName": ref("ApiFn"), "Principal": "apigateway.amazonaws.com",
    "SourceArn": sub("arn:aws:execute-api:${AWS::Region}:${AWS::AccountId}:${HttpApi}/*")})

# ---- web hosting ----
res("WebApp", "AWS::Amplify::App", {"Name": "ytflow", "Platform": "WEB"})
res("WebBranch", "AWS::Amplify::Branch", {"AppId": att("WebApp", "AppId"), "BranchName": "main", "Stage": "PRODUCTION", "EnableAutoBuild": False})

T = {
    "AWSTemplateFormatVersion": "2010-09-09",
    "Description": "ytflow: drag-and-drop video workflows (canvas, run engine with retries, versioned nodes)",
    "Parameters": {
        "Phase": {"Type": "String", "AllowedValues": ["1", "2"], "Default": "1"},
        "RunnerKey": {"Type": "String", "Default": "core/none.zip", "Description": "S3 key of the node runner zip (core + Python packages)"},
        "CoreKey": {"Type": "String", "Default": "core/none.zip"},
        "NodeMemory": {"Type": "Number", "Default": 3008},
        "VpcId": {"Type": "String"},
        "Subnets": {"Type": "List<String>", "Description": "Three public subnets (the default VPC's are fine)"},
    },
    "Conditions": {FULL: {"Fn::Equals": [ref("Phase"), "2"]}},
    "Resources": R,
    "Outputs": {
        "ArtifactBucket": {"Value": ref("ArtifactBucket")}, "MediaBucket": {"Value": ref("MediaBucket")},
        "ApiUrl": {"Condition": FULL, "Value": att("HttpApi", "ApiEndpoint")},
        "UserPoolId": {"Condition": FULL, "Value": ref("UserPool")},
        "ClientId": {"Condition": FULL, "Value": ref("UserPoolClient")},
        "WebAppId": {"Condition": FULL, "Value": att("WebApp", "AppId")},
        "WebUrl": {"Condition": FULL, "Value": sub("https://main.${WebApp.DefaultDomain}")},
    },
}
print(json.dumps(T, indent=1))
