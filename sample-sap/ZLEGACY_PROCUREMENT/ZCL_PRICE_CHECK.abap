*----------------------------------------------------------------------*
* Class ZCL_PRICE_CHECK
* Price Comparison and Threshold Validation
*
* Validates purchase order amounts against configurable
* thresholds and performs price comparison with historical data.
*----------------------------------------------------------------------*
CLASS zcl_price_check DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    METHODS is_within_threshold
      IMPORTING
        iv_amount    TYPE netpr
        iv_threshold TYPE netpr
      RETURNING VALUE(rv_within) TYPE abap_bool.

    METHODS get_price_deviation
      IMPORTING
        iv_material TYPE matnr
        iv_price    TYPE netpr
      RETURNING VALUE(rv_deviation) TYPE p.

  PROTECTED SECTION.

  PRIVATE SECTION.

    METHODS get_historical_avg_price
      IMPORTING iv_material TYPE matnr
      RETURNING VALUE(rv_avg) TYPE netpr.

ENDCLASS.

CLASS zcl_price_check IMPLEMENTATION.

  METHOD is_within_threshold.
    IF iv_amount <= iv_threshold.
      rv_within = abap_true.
    ELSE.
      rv_within = abap_false.
    ENDIF.
  ENDMETHOD.

  METHOD get_price_deviation.
    DATA: lv_avg TYPE netpr.
    lv_avg = get_historical_avg_price( iv_material ).

    IF lv_avg > 0.
      rv_deviation = ( iv_price - lv_avg ) / lv_avg * 100.
    ELSE.
      rv_deviation = 0.
    ENDIF.
  ENDMETHOD.

  METHOD get_historical_avg_price.
    " Direct SQL on standard table — should use CDS view
    SELECT AVG( netpr ) FROM ekpo
      INTO rv_avg
      WHERE matnr = iv_material
        AND aedat >= sy-datum - 365.
  ENDMETHOD.

ENDCLASS.
