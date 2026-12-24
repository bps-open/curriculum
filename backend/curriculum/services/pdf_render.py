"""The PDF writer, also runnable as an isolated child of the publication task."""

import os
import signal
import subprocess
import sys


def no_external_resources(url):
    # Curriculum text may contain URLs; PDF generation must never fetch them.
    raise ValueError("A kiadvány nem tölt be külső erőforrást: " + url)


def write_pdf(html, output):
    from weasyprint import HTML

    HTML(
        string=html,
        base_url="https://admin.budapestschool.org/",
        url_fetcher=no_external_resources,
    ).write_pdf(output)


def render_pdf(html, is_running):
    """Render in an isolated child and kill it when the calling job is superseded."""
    if not is_running():
        return None
    process = subprocess.Popen(
        [sys.executable, "-m", "curriculum.services.pdf_render", str(os.getpid())],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
    )
    try:
        data = html.encode("utf-8")
        while is_running():
            try:
                pdf, _ = process.communicate(input=data, timeout=1)
            except subprocess.TimeoutExpired:
                data = None
                continue
            if process.returncode:
                raise subprocess.CalledProcessError(process.returncode, process.args)
            return pdf
    finally:
        process.kill()
        process.wait()
        process.stdin.close()
        process.stdout.close()


if __name__ == "__main__":
    # On the Linux worker, a hard task timeout or worker crash also kills its renderer.
    if sys.platform == "linux":
        import ctypes

        libc = ctypes.CDLL(None, use_errno=True)
        if libc.prctl(1, signal.SIGKILL, 0, 0, 0) != 0:  # PR_SET_PDEATHSIG
            raise OSError(ctypes.get_errno(), "PR_SET_PDEATHSIG")
    if os.getppid() != int(sys.argv[1]):
        sys.exit(1)
    write_pdf(sys.stdin.buffer.read().decode("utf-8"), sys.stdout.buffer)
