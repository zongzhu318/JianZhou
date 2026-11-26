"""Launch the newly built desktop process in its native windowing environment."""
import subprocess
import sys
import time

process = subprocess.Popen([sys.argv[1]])
try:
    time.sleep(4)
    if process.poll() is not None:
        raise SystemExit(f"Desktop process exited during startup: {process.returncode}")
    print("Desktop process remained active after startup")
finally:
    if process.poll() is None:
        process.terminate()
        process.wait(timeout=10)
