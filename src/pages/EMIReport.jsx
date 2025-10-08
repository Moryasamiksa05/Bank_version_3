import React, { useEffect, useState } from "react";
import {
  Box,
  Container,
  Typography,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Paper,
  Button,
  Grid,
  Dialog,
  DialogContent,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import jsPDF from "jspdf";

export default function EMIReport() {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState("");
  const [filteredLoans, setFilteredLoans] = useState([]);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [openPreview, setOpenPreview] = useState(false);

  const randomDate = () => {
    const start = new Date(2023, 0, 1).getTime();
    const end = new Date().getTime();
    return new Date(start + Math.random() * (end - start))
      .toISOString()
      .split("T")[0];
  };

  useEffect(() => {
    const stored = localStorage.getItem("members");
    if (stored) {
      const data = JSON.parse(stored);
      setMembers(data);

      const allLoans = data.flatMap((m) =>
        (m.loans || []).map((loan) => ({
          ...loan,
          memberId: m.memberId,
          memberName: m.name,
          recovery: loan.recovery || Math.floor((loan.principal || 0) / 2),
          paymentDate: loan.paymentDate || randomDate(),
          dueDate: loan.dueDate || randomDate(),
        }))
      );
      setFilteredLoans(allLoans);
    }
  }, []);

  useEffect(() => {
    if (!search) {
      const allLoans = members.flatMap((m) =>
        (m.loans || []).map((loan) => ({
          ...loan,
          memberId: m.memberId,
          memberName: m.name,
          recovery: loan.recovery || Math.floor((loan.principal || 0) / 2),
          paymentDate: loan.paymentDate || randomDate(),
          dueDate: loan.dueDate || randomDate(),
        }))
      );
      setFilteredLoans(allLoans);
    } else {
      const lower = search.toLowerCase();
      const filtered = members.flatMap((m) =>
        (m.loans || [])
          .filter(
            () =>
              m.memberId.toLowerCase().includes(lower) ||
              m.name.toLowerCase().includes(lower)
          )
          .map((loan) => ({
            ...loan,
            memberId: m.memberId,
            memberName: m.name,
            recovery: loan.recovery || Math.floor((loan.principal || 0) / 2),
            paymentDate: loan.paymentDate || randomDate(),
            dueDate: loan.dueDate || randomDate(),
          }))
      );
      setFilteredLoans(filtered);
    }
  }, [search, members]);

  // -------- Generate PDF (Column style) --------
  const handleDownload = () => {
    const doc = new jsPDF("portrait", "pt", "a4");
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // ===== HEADER =====
    doc.setFillColor(25, 118, 210);
    doc.rect(0, 0, pageWidth, 45, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("Loan EMI Report", 40, 28);
    doc.setFontSize(11);
    doc.text(
      `Generated on: ${new Date().toLocaleDateString()}`,
      pageWidth - 40,
      28,
      { align: "right" }
    );

    let y = 80;

    // HELPERS 
    const formatCurrency = (val) => {
      if (!val || isNaN(val)) return "-";
      return (
        "Rs. " +
        Number(val).toLocaleString("en-IN", { maximumFractionDigits: 2 })
      );
    };

    const wrapText = (text, x, y, maxWidth) => {
      const lines = doc.splitTextToSize(String(text), maxWidth);
      doc.text(lines, x, y);
      return lines.length * 14; // return height used (line count × line height)
    };

    filteredLoans.forEach((loan) => {
      if (y > pageHeight - 220) {
        doc.addPage();
        y = 80;
      }

      const cardHeight = 190;
      doc.setDrawColor(200);
      doc.setLineWidth(0.8);
      doc.roundedRect(30, y - 20, pageWidth - 60, cardHeight, 8, 8);

      //  MEMBER NAME 
      doc.setFont("helvetica", "bold");
      doc.setTextColor(25, 118, 210);
      doc.setFontSize(13);
      doc.text(
        `${loan.memberName || "-"} (${loan.memberId || "-"})`,
        50,
        y + 5
      );

      //  HIGHLIGHTED LOAN ID 
      const loanIdY = y + 25;
      const loanIdText = `Loan ID: ${loan.loanId || "-"}`;
      const boxWidth = pageWidth - 100;

      doc.setFillColor(227, 242, 253);
      doc.roundedRect(50, loanIdY - 12, boxWidth, 22, 4, 4, "F");

      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      wrapText(loanIdText, 60, loanIdY + 4, boxWidth - 20);

      // OTHER DETAILS 
      doc.setFont("helvetica", "normal");
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(11);

      const leftColX1 = 60;
      const leftColX2 = 200;
      const rightColX1 = 340;
      const rightColX2 = 480;
      let rowY = loanIdY + 35;

      const leftCol = [
        ["Loan Amount", formatCurrency(loan.principal)],
        ["Tenure", `${loan.tenureMonths || 0} months`],
        ["EMI", formatCurrency(loan.emi)],
      ];

      const rightCol = [
        ["Total Payable", formatCurrency(loan.totalPayable)],
        ["Recovery", formatCurrency(loan.recovery)],
        ["Payment Date", loan.paymentDate || "-"],
        ["Due Date", loan.dueDate || "-"],
      ];

      const maxWidthLeft = 120;
      const maxWidthRight = 120;

      // LEFT COLUMN
      leftCol.forEach(([label, value]) => {
        doc.setFont("helvetica", "bold");
        doc.text(`${label}:`, leftColX1, rowY);
        doc.setFont("helvetica", "normal");
        const heightUsed = wrapText(
          String(value),
          leftColX2,
          rowY,
          maxWidthLeft
        );
        rowY += heightUsed + 8; // adjust spacing based on wrapped lines
      });

      // RIGHT COLUMN
      let rightRowY = loanIdY + 35;
      rightCol.forEach(([label, value]) => {
        doc.setFont("helvetica", "bold");
        doc.text(`${label}:`, rightColX1, rightRowY);
        doc.setFont("helvetica", "normal");
        const heightUsed = wrapText(
          String(value),
          rightColX2,
          rightRowY,
          maxWidthRight
        );
        rightRowY += heightUsed + 8;
      });

      y += cardHeight + 25;
    });

    //  FOOTER 
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.setTextColor(120);
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - 60, pageHeight - 20);
    }

    //  PREVIEW 
    const blobPDF = doc.output("blob");
    const url = URL.createObjectURL(blobPDF);
    setPreviewUrl(url);
    setOpenPreview(true);
  };

  const confirmDownload = () => {
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = "Loan_EMI_Report.pdf";
    link.click();
    setOpenPreview(false);
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Paper
        sx={{
          p: { xs: 2, md: 4 },
          borderRadius: 4,
          boxShadow: 6,
          background: "linear-gradient(145deg, #e3f2fd, #ffffff)",
        }}
      >
        <Typography
          variant="h4"
          align="center"
          sx={{
            fontWeight: "bold",
            color: "#0d47a1",
            mb: 4,
            textShadow: "0 1px 2px rgba(0,0,0,0.1)",
          }}
        >
          Loan EMI Report
        </Typography>

        <Grid
          container
          spacing={2}
          alignItems="center"
          justifyContent="space-between"
          mb={3}
        >
          <Grid item xs={12} sm={6} md={4}>
            <TextField
              fullWidth
              label="Search by Member ID / Name"
              variant="outlined"
              size="small"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Grid>
          <Grid item xs={12} sm={6} md="auto">
            <Button
              variant="contained"
              onClick={handleDownload}
              startIcon={<DownloadIcon />}
              sx={{
                borderRadius: 3,
                px: 3,
                background: "linear-gradient(90deg,#1976d2,#42a5f5)",
                fontWeight: "bold",
              }}
            >
              Generate Report
            </Button>
          </Grid>
        </Grid>

        {/* Table view for on-screen display */}
        <Box
          sx={{
            overflowX: "auto",
            borderRadius: 2,
            boxShadow: 2,
            "&::-webkit-scrollbar": { height: "8px" },
            "&::-webkit-scrollbar-thumb": {
              background: "#90caf9",
              borderRadius: "10px",
            },
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow sx={{ backgroundColor: "#e3f2fd" }}>
                {[
                  "Loan ID",
                  "Member ID",
                  "Member Name",
                  "Loan Amount",
                  "Tenure",
                  "EMI",
                  "Total Payable",
                  "Recovery",
                  "Payment Date",
                  "Due Date",
                ].map((h) => (
                  <TableCell
                    key={h}
                    sx={{
                      fontWeight: "bold",
                      whiteSpace: "nowrap",
                      fontSize: { xs: "0.75rem", sm: "0.9rem" },
                    }}
                  >
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredLoans.length > 0 ? (
                filteredLoans.map((loan) => (
                  <TableRow
                    key={loan.loanId}
                    hover
                    sx={{
                      "&:hover": { backgroundColor: "#f5f9ff" },
                      transition: "0.2s",
                    }}
                  >
                    <TableCell>{loan.loanId}</TableCell>
                    <TableCell>{loan.memberId}</TableCell>
                    <TableCell>{loan.memberName}</TableCell>
                    <TableCell>₹{loan.principal}</TableCell>
                    <TableCell>{loan.tenureMonths}</TableCell>
                    <TableCell>₹{loan.emi}</TableCell>
                    <TableCell>₹{loan.totalPayable}</TableCell>
                    <TableCell>₹{loan.recovery}</TableCell>
                    <TableCell>{loan.paymentDate}</TableCell>
                    <TableCell>{loan.dueDate}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={10} align="center" sx={{ py: 3 }}>
                    No records found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </Paper>

      {/* PDF PREVIEW  */}
      <Dialog
        open={openPreview}
        onClose={() => setOpenPreview(false)}
        fullWidth
        maxWidth="lg"
        PaperProps={{
          sx: {
            borderRadius: 4,
            overflow: "hidden",
          },
        }}
      >
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          px={2}
          py={1.5}
          sx={{
            background: "linear-gradient(90deg,#1976d2,#2196f3)",
            color: "#fff",
            fontWeight: "bold",
          }}
        >
          Loan EMI Report Preview
          <IconButton
            onClick={() => setOpenPreview(false)}
            sx={{
              color: "white",
              "&:hover": { backgroundColor: "rgba(255,255,255,0.2)" },
            }}
          >
            <CloseIcon />
          </IconButton>
        </Box>

        <DialogContent sx={{ backgroundColor: "#fafafa" }}>
          {previewUrl && (
            <iframe
              src={previewUrl}
              title="PDF Preview"
              width="100%"
              height="600px"
              style={{
                border: "none",
                borderRadius: "8px",
                boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
              }}
            />
          )}
          <Box display="flex" justifyContent="center" mt={3}>
            <Button
              variant="contained"
              color="primary"
              onClick={confirmDownload}
              startIcon={<DownloadIcon />}
              sx={{
                borderRadius: 3,
                px: 3,
                fontWeight: "bold",
              }}
            >
              Confirm & Download
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Container>
  );
}
