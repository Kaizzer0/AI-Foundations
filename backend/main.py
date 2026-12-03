from asyncio import Semaphore
from contextlib import asynccontextmanager
from functools import lru_cache
import json
import logging
from pathlib import Path
from pickle import UnpicklingError
import subprocess
import sys
from typing import Annotated, Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints
from starlette.concurrency import run_in_threadpool

from . import route, logic_service, food

ROOT = Path(__file__).resolve().parents[1]
SHORT = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=90)]
SENTENCE = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
limited = Semaphore(3)
logger = logging.getLogger('uvicorn.error')

@asynccontextmanager
async def lifespan(app):
    await run_in_threadpool(route.city_map)
    await run_in_threadpool(food.status)
    yield

app = FastAPI(title='CT223H · Nền tảng Trí tuệ nhân tạo', version='1.0.0', lifespan=lifespan)
app.mount('/assets-local', StaticFiles(directory=ROOT / 'assets'), name='assets')

class GridRequest(BaseModel):
    m: int = Field(default=4, ge=0, le=12)
    n: int = Field(default=3, ge=0, le=12)

class RouteRequest(BaseModel):
    start: SHORT = 'landmark=gates'
    end: SHORT = 'landmark=green_library'
    waypoints: list[SHORT] = Field(default_factory=list, max_length=5)
    algorithm: Literal['ucs', 'astar'] = 'ucs'
    heuristic: Literal['straight-line', 'no-waypoints'] = 'straight-line'

class PropRequest(BaseModel):
    problem: Literal['1a', '1b', '1c'] = '1a'
    values: dict[Literal['Summer','California','Rain','Wet','Sprinklers','Day','Night'], bool] = Field(default_factory=dict)

class FamilyRequest(BaseModel):
    facts: list[SHORT] = Field(default_factory=list, max_length=20)
    query: SHORT | None = None

class ParseRequest(BaseModel):
    sentence: SENTENCE

class QueryRequest(ParseRequest):
    facts: list[SENTENCE] = Field(default_factory=list, max_length=16)

def response_or_400(work, *args):
    try:
        return work(*args)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error

def run_logic(operation, payload_json):
    try:
        result = subprocess.run([sys.executable, '-m', 'backend.logic_service', operation], cwd=ROOT,
                                input=payload_json, encoding='utf-8', capture_output=True, timeout=12)
        result.check_returncode()
        payload = json.loads(result.stdout)
    except subprocess.TimeoutExpired as error:
        raise HTTPException(504, 'Suy luận vượt quá 12 giây. Hãy giảm số lượng dữ kiện.') from error
    except (subprocess.CalledProcessError, json.JSONDecodeError) as error:
        logger.error('Logic worker failure in %s: %s', operation, getattr(error, 'stderr', str(error)))
        raise HTTPException(500, 'Bộ suy luận gặp lỗi khi xử lý yêu cầu.') from error
    if 'error' in payload:
        raise HTTPException(400, payload['error'])
    return payload['result']

@lru_cache(maxsize=2)
def static_logic(operation):
    return run_logic(operation, '{}')

@app.get('/api/health')
def health():
    model = food.status()
    return dict(status='ok', food=model, route=dict(ready=True, locations=len(route.city_map().geoLocations)),
                logic=dict(ready=True, engine='Stanford CS221'))

@app.get('/api/food/samples')
def food_samples():
    return food.samples()

@app.get('/api/food/metrics')
def food_metrics():
    return food.metrics()

@app.post('/api/food/predict')
async def food_predict(file: UploadFile | None = File(default=None), sample_id: str | None = Form(default=None)):
    content = None
    if file is not None:
        try:
            content = await file.read(food.MAX_BYTES + 1)
        finally:
            await file.close()
    try:
        async with limited:
            return await run_in_threadpool(food.predict, content, sample_id)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    except OverflowError as error:
        raise HTTPException(413, str(error)) from error
    except (OSError, RuntimeError, ImportError, UnpicklingError, KeyError) as error:
        logger.warning('Food inference unavailable: %s', error)
        raise HTTPException(503, 'Mô hình Food-101 chưa sẵn sàng. Kiểm tra trạng thái mô hình.') from error

@app.get('/api/route/locations')
def route_locations():
    return route.locations()

@app.get('/api/route/network')
def route_network():
    return route.network()

@app.post('/api/route/grid')
def route_grid(request: GridRequest):
    return route.grid_search(request.m, request.n)

@app.post('/api/route/search')
async def route_search(request: RouteRequest):
    async with limited:
        return await run_in_threadpool(response_or_400, lambda: route.search(**request.model_dump()))

@app.post('/api/route/compare')
async def route_compare(request: RouteRequest):
    async with limited:
        def compare():
            data = request.model_dump(exclude={'algorithm'})
            return {algorithm: route.search(algorithm=algorithm, **data) for algorithm in ('ucs', 'astar')}
        return await run_in_threadpool(response_or_400, compare)

@app.post('/api/logic/propositional')
def propositions(request: PropRequest):
    return logic_service.propositional(request.problem, request.values)

@app.post('/api/logic/first-order')
async def first_order(request: FamilyRequest):
    async with limited:
        return await run_in_threadpool(run_logic, 'first_order', request.model_dump_json())

@app.post('/api/logic/liar-puzzle')
async def liar_puzzle():
    async with limited:
        return await run_in_threadpool(static_logic, 'liar')

@app.post('/api/logic/odd-even')
async def odd_even():
    async with limited:
        return await run_in_threadpool(static_logic, 'odd_even')

@app.post('/api/logic/parse')
def semantic_parse(request: ParseRequest):
    return response_or_400(logic_service.parse, request.sentence)

@app.post('/api/logic/query')
async def semantic_query(request: QueryRequest):
    async with limited:
        return await run_in_threadpool(run_logic, 'query_semantic', request.model_dump_json())
