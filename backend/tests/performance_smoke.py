"""Local API latency at >= 2,000 loans. Fixture must be loaded first."""
import time
from workflow_smoke import Session

def main():
    admin=Session().login("admin")
    assert len(admin.get("/loans")["loans"]) >= 2000
    for path in ("/items","/loans","/loans/overdue","/reports/currently-out","/reports/monthly","/reservations"):
        timings=[]
        for _ in range(5):
            start=time.perf_counter()
            admin.get(path)
            timings.append(time.perf_counter()-start)
        print(f"{path}: max={max(timings)*1000:.1f} ms (5 local requests)")
        assert max(timings)<2.0,path
    print("ALL PERFORMANCE SMOKE CHECKS PASSED")
if __name__=="__main__":
    main()
