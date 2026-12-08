import matplotlib.pyplot as plt
import matplotlib.patches as patches

def draw_architecture():
    fig, ax = plt.subplots(figsize=(10, 6), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 60)
    ax.axis('off')

    # Color Palette (Publication style: Navy, Slate, Teal, Soft Gray, Soft Red for Cloud)
    c_edge_bg = "#F8FAFC"
    c_edge_border = "#2563EB"
    c_cloud_bg = "#FFFBEB"
    c_cloud_border = "#D97706"
    c_box = "#FFFFFF"
    c_box_border = "#334155"
    c_highlight = "#EFF6FF"
    c_highlight_border = "#1D4ED8"
    c_sqlite = "#ECFDF5"
    c_sqlite_border = "#059669"
    c_onnx = "#F5F3FF"
    c_onnx_border = "#7C3AED"

    # Edge Subsystem Boundary (On-Device)
    edge_box = patches.FancyBboxPatch(
        (3, 3), 60, 54,
        boxstyle="round,pad=0.8,rounding_size=2",
        linewidth=1.8, edgecolor=c_edge_border, facecolor=c_edge_bg, linestyle="-"
    )
    ax.add_patch(edge_box)
    ax.text(5, 54.5, "ON-DEVICE EDGE BOUNDARY (100% Private & Offline Capable)", 
            fontsize=10, fontweight='bold', color=c_edge_border, family='sans-serif')

    # Cloud Subsystem Boundary
    cloud_box = patches.FancyBboxPatch(
        (66, 15), 31, 42,
        boxstyle="round,pad=0.8,rounding_size=2",
        linewidth=1.8, edgecolor=c_cloud_border, facecolor=c_cloud_bg, linestyle="--"
    )
    ax.add_patch(cloud_box)
    ax.text(68, 54.5, "REMOTE CLOUD SERVICES\n(Zero Financial Data Egress)", 
            fontsize=9, fontweight='bold', color=c_cloud_border, family='sans-serif')

    # Component helper
    def add_node(x, y, w, h, title, subtitle="", bgcolor=c_box, bordercolor=c_box_border, textcolor="#0F172A"):
        box = patches.FancyBboxPatch(
            (x, y), w, h,
            boxstyle="round,pad=0.3,rounding_size=1",
            linewidth=1.2, edgecolor=bordercolor, facecolor=bgcolor
        )
        ax.add_patch(box)
        if subtitle:
            ax.text(x + w/2, y + h/2 + 1.2, title, fontsize=8.5, fontweight='bold', 
                    ha='center', va='center', color=textcolor, family='sans-serif')
            ax.text(x + w/2, y + h/2 - 1.5, subtitle, fontsize=7, 
                    ha='center', va='center', color="#475569", family='sans-serif')
        else:
            ax.text(x + w/2, y + h/2, title, fontsize=8.5, fontweight='bold', 
                    ha='center', va='center', color=textcolor, family='sans-serif')

    # --- EDGE NODES ---
    # Ingestion
    add_node(6, 42, 22, 7.5, "Multimodal User Ingestion", "Bank SMS | Voice | Text (Indic)", bgcolor="#FFFFFF")
    
    # Path A: Autonomous SMS / Offline Path
    add_node(6, 28, 22, 7.5, "DLT & Regex Parser", "TRAI Header / Amount / Vendor", bgcolor="#FFFFFF")
    add_node(6, 14, 22, 7.5, "On-Device SetFit ONNX", "22.9 MB INT8 Expense Classifier", bgcolor=c_onnx, bordercolor=c_onnx_border, textcolor="#5B21B6")

    # Local SQLite
    add_node(33, 14, 26, 12, "Local SQLite Encrypted Ledger", "Deterministic Aggregation (SUM, AVG)\nStrict On-Device Storage", 
             bgcolor=c_sqlite, bordercolor=c_sqlite_border, textcolor="#065F46")

    # Path B: Conversational / NL Query Path
    add_node(33, 42, 26, 7.5, "PII Masking & Privacy Filter", "Strips Sensitive Account & Tx Data", bgcolor=c_highlight, bordercolor=c_highlight_border)
    add_node(33, 29, 26, 7.5, "Client-Side AST Validator", "Enforces Read-Only SELECT Grammar", bgcolor="#FFF1F2", bordercolor="#E11D48", textcolor="#9F1239")

    # --- CLOUD NODES ---
    add_node(69, 41, 25, 8, "IndicTrans2 Translation", "Bi-directional Indic <-> English", bgcolor="#FFFFFF", bordercolor="#B45309")
    add_node(69, 23, 25, 9, "LLM Text-to-SQL Engine", "Groq API (Infers SQL from Schema)", bgcolor="#FFFFFF", bordercolor="#B45309")

    # --- ARROWS ---
    # Helper for arrow
    def draw_arrow(x1, y1, x2, y2, label="", color="#1E293B", style="->", rad=0.0, lw=1.2, label_y_offset=1.2):
        arrow = patches.FancyArrowPatch(
            (x1, y1), (x2, y2),
            connectionstyle=f"arc3,rad={rad}",
            arrowstyle=style,
            color=color,
            linewidth=lw,
            mutation_scale=10
        )
        ax.add_patch(arrow)
        if label:
            mx, my = (x1 + x2)/2, (y1 + y2)/2 + label_y_offset
            ax.text(mx, my, label, fontsize=6.8, fontweight='bold', ha='center', va='center', 
                    color=color, family='sans-serif', bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="none", alpha=0.85))

    # Flow 1: Offline SMS ingestion
    draw_arrow(17, 42, 17, 35.5, label="SMS", color="#0284C7")
    draw_arrow(17, 28, 17, 21.5, label="Parsed Tx", color="#0284C7")
    draw_arrow(28, 17.5, 33, 17.5, label="Categorized Tx", color="#059669")

    # Flow 2: Conversational NL Query
    draw_arrow(28, 45.7, 33, 45.7, label="Query", color="#2563EB")
    draw_arrow(59, 45.7, 69, 45.7, label="Clean Text", color="#D97706", lw=1.4)
    draw_arrow(81.5, 41, 81.5, 32, label="English Prompt", color="#D97706")
    draw_arrow(69, 27.5, 59, 32.5, label="SQL Query Only", color="#D97706", lw=1.4, rad=-0.1)

    # Flow 3: AST to SQLite & Verification
    draw_arrow(46, 29, 46, 26, label="Safe SQL", color="#E11D48")
    
    # Flow 4: SQLite Result to Display
    draw_arrow(46, 14, 46, 7.5)
    ax.text(46, 6, "Deterministic Result Presentation & Back-Translation to User", 
            fontsize=8, fontweight='bold', ha='center', color="#0F172A", family='sans-serif')

    plt.tight_layout()
    plt.savefig("architecture_diagram.png", dpi=300, bbox_inches='tight')
    plt.savefig("architecture_diagram.pdf", bbox_inches='tight')
    print("Architecture diagram generated as PNG and PDF.")

if __name__ == '__main__':
    draw_architecture()

